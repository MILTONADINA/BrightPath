//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_outcomes_regulator_submission_view_dto.g.dart';

/// AlumniOutcomesRegulatorSubmissionViewDto
///
/// Properties:
/// * [id]
/// * [regulator]
/// * [schemaVersion]
/// * [datasetDigest]
/// * [state] - PREPARED when first recorded
@BuiltValue()
abstract class AlumniOutcomesRegulatorSubmissionViewDto
    implements
        Built<
          AlumniOutcomesRegulatorSubmissionViewDto,
          AlumniOutcomesRegulatorSubmissionViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'regulator')
  String get regulator;

  @BuiltValueField(wireName: r'schema_version')
  String get schemaVersion;

  @BuiltValueField(wireName: r'dataset_digest')
  String get datasetDigest;

  /// PREPARED when first recorded
  @BuiltValueField(wireName: r'state')
  String get state;

  AlumniOutcomesRegulatorSubmissionViewDto._();

  factory AlumniOutcomesRegulatorSubmissionViewDto([
    void updates(AlumniOutcomesRegulatorSubmissionViewDtoBuilder b),
  ]) = _$AlumniOutcomesRegulatorSubmissionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOutcomesRegulatorSubmissionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOutcomesRegulatorSubmissionViewDto> get serializer =>
      _$AlumniOutcomesRegulatorSubmissionViewDtoSerializer();
}

class _$AlumniOutcomesRegulatorSubmissionViewDtoSerializer
    implements PrimitiveSerializer<AlumniOutcomesRegulatorSubmissionViewDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOutcomesRegulatorSubmissionViewDto,
    _$AlumniOutcomesRegulatorSubmissionViewDto,
  ];

  @override
  final String wireName = r'AlumniOutcomesRegulatorSubmissionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOutcomesRegulatorSubmissionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'regulator';
    yield serializers.serialize(
      object.regulator,
      specifiedType: const FullType(String),
    );
    yield r'schema_version';
    yield serializers.serialize(
      object.schemaVersion,
      specifiedType: const FullType(String),
    );
    yield r'dataset_digest';
    yield serializers.serialize(
      object.datasetDigest,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOutcomesRegulatorSubmissionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AlumniOutcomesRegulatorSubmissionViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'regulator':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.regulator = valueDes;
          break;
        case r'schema_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schemaVersion = valueDes;
          break;
        case r'dataset_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.datasetDigest = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOutcomesRegulatorSubmissionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOutcomesRegulatorSubmissionViewDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
