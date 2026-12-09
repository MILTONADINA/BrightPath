//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_contribution_correction_response_dto.g.dart';

/// AlumniContributionCorrectionResponseDto
///
/// Properties:
/// * [id] - Family id
/// * [acceptanceId]
/// * [acceptanceVersion]
/// * [correctsVersion] - Acceptance version this correction supersedes
/// * [state]
/// * [custodyOutcome]
@BuiltValue()
abstract class AlumniContributionCorrectionResponseDto
    implements
        Built<
          AlumniContributionCorrectionResponseDto,
          AlumniContributionCorrectionResponseDtoBuilder
        > {
  /// Family id
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'acceptance_id')
  String get acceptanceId;

  @BuiltValueField(wireName: r'acceptance_version')
  int get acceptanceVersion;

  /// Acceptance version this correction supersedes
  @BuiltValueField(wireName: r'corrects_version')
  int? get correctsVersion;

  @BuiltValueField(wireName: r'state')
  AlumniContributionCorrectionResponseDtoStateEnum get state;
  // enum stateEnum {  CORRECTED,  };

  @BuiltValueField(wireName: r'custody_outcome')
  String get custodyOutcome;

  AlumniContributionCorrectionResponseDto._();

  factory AlumniContributionCorrectionResponseDto([
    void updates(AlumniContributionCorrectionResponseDtoBuilder b),
  ]) = _$AlumniContributionCorrectionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniContributionCorrectionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniContributionCorrectionResponseDto> get serializer =>
      _$AlumniContributionCorrectionResponseDtoSerializer();
}

class _$AlumniContributionCorrectionResponseDtoSerializer
    implements PrimitiveSerializer<AlumniContributionCorrectionResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniContributionCorrectionResponseDto,
    _$AlumniContributionCorrectionResponseDto,
  ];

  @override
  final String wireName = r'AlumniContributionCorrectionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniContributionCorrectionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'acceptance_id';
    yield serializers.serialize(
      object.acceptanceId,
      specifiedType: const FullType(String),
    );
    yield r'acceptance_version';
    yield serializers.serialize(
      object.acceptanceVersion,
      specifiedType: const FullType(int),
    );
    yield r'corrects_version';
    yield object.correctsVersion == null
        ? null
        : serializers.serialize(
            object.correctsVersion,
            specifiedType: const FullType.nullable(int),
          );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        AlumniContributionCorrectionResponseDtoStateEnum,
      ),
    );
    yield r'custody_outcome';
    yield serializers.serialize(
      object.custodyOutcome,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniContributionCorrectionResponseDto object, {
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
    required AlumniContributionCorrectionResponseDtoBuilder result,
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
        case r'acceptance_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.acceptanceId = valueDes;
          break;
        case r'acceptance_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.acceptanceVersion = valueDes;
          break;
        case r'corrects_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.correctsVersion = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniContributionCorrectionResponseDtoStateEnum,
                    ),
                  )
                  as AlumniContributionCorrectionResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'custody_outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.custodyOutcome = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniContributionCorrectionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniContributionCorrectionResponseDtoBuilder();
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

class AlumniContributionCorrectionResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CORRECTED')
  static const AlumniContributionCorrectionResponseDtoStateEnum CORRECTED =
      _$alumniContributionCorrectionResponseDtoStateEnum_CORRECTED;

  static Serializer<AlumniContributionCorrectionResponseDtoStateEnum>
  get serializer =>
      _$alumniContributionCorrectionResponseDtoStateEnumSerializer;

  const AlumniContributionCorrectionResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<AlumniContributionCorrectionResponseDtoStateEnum>
  get values => _$alumniContributionCorrectionResponseDtoStateEnumValues;
  static AlumniContributionCorrectionResponseDtoStateEnum valueOf(
    String name,
  ) => _$alumniContributionCorrectionResponseDtoStateEnumValueOf(name);
}
