//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'evaluate_prerequisites_dto.g.dart';

/// EvaluatePrerequisitesDto
///
/// Properties:
/// * [intentId] - Idempotency key for this evaluation
/// * [organizationId]
/// * [studentId]
/// * [courseKey] - Course whose prerequisites apply
/// * [cataloguePublicationVersion] - Catalogue publication version the client read; a different live version yields a stale-catalogue outcome
@BuiltValue()
abstract class EvaluatePrerequisitesDto
    implements
        Built<EvaluatePrerequisitesDto, EvaluatePrerequisitesDtoBuilder> {
  /// Idempotency key for this evaluation
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Course whose prerequisites apply
  @BuiltValueField(wireName: r'course_key')
  String get courseKey;

  /// Catalogue publication version the client read; a different live version yields a stale-catalogue outcome
  @BuiltValueField(wireName: r'catalogue_publication_version')
  num get cataloguePublicationVersion;

  EvaluatePrerequisitesDto._();

  factory EvaluatePrerequisitesDto([
    void updates(EvaluatePrerequisitesDtoBuilder b),
  ]) = _$EvaluatePrerequisitesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EvaluatePrerequisitesDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EvaluatePrerequisitesDto> get serializer =>
      _$EvaluatePrerequisitesDtoSerializer();
}

class _$EvaluatePrerequisitesDtoSerializer
    implements PrimitiveSerializer<EvaluatePrerequisitesDto> {
  @override
  final Iterable<Type> types = const [
    EvaluatePrerequisitesDto,
    _$EvaluatePrerequisitesDto,
  ];

  @override
  final String wireName = r'EvaluatePrerequisitesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EvaluatePrerequisitesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'course_key';
    yield serializers.serialize(
      object.courseKey,
      specifiedType: const FullType(String),
    );
    yield r'catalogue_publication_version';
    yield serializers.serialize(
      object.cataloguePublicationVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EvaluatePrerequisitesDto object, {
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
    required EvaluatePrerequisitesDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'course_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.courseKey = valueDes;
          break;
        case r'catalogue_publication_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.cataloguePublicationVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EvaluatePrerequisitesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EvaluatePrerequisitesDtoBuilder();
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
