//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'approve_issuer_schema_dto.g.dart';

/// ApproveIssuerSchemaDto
///
/// Properties:
/// * [intentId] - Client idempotency key
/// * [issuerId] - Approved transcript issuer identifier
/// * [allowedFields] - Fields this issuer may receive. Must come from the closed transcript catalogue: learner_name, student_number, programme_name, courses, credits_earned, cumulative_gpa, completion_status, issue_date.
@BuiltValue()
abstract class ApproveIssuerSchemaDto
    implements Built<ApproveIssuerSchemaDto, ApproveIssuerSchemaDtoBuilder> {
  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Approved transcript issuer identifier
  @BuiltValueField(wireName: r'issuer_id')
  String get issuerId;

  /// Fields this issuer may receive. Must come from the closed transcript catalogue: learner_name, student_number, programme_name, courses, credits_earned, cumulative_gpa, completion_status, issue_date.
  @BuiltValueField(wireName: r'allowed_fields')
  BuiltList<String> get allowedFields;

  ApproveIssuerSchemaDto._();

  factory ApproveIssuerSchemaDto([
    void updates(ApproveIssuerSchemaDtoBuilder b),
  ]) = _$ApproveIssuerSchemaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApproveIssuerSchemaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApproveIssuerSchemaDto> get serializer =>
      _$ApproveIssuerSchemaDtoSerializer();
}

class _$ApproveIssuerSchemaDtoSerializer
    implements PrimitiveSerializer<ApproveIssuerSchemaDto> {
  @override
  final Iterable<Type> types = const [
    ApproveIssuerSchemaDto,
    _$ApproveIssuerSchemaDto,
  ];

  @override
  final String wireName = r'ApproveIssuerSchemaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApproveIssuerSchemaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'issuer_id';
    yield serializers.serialize(
      object.issuerId,
      specifiedType: const FullType(String),
    );
    yield r'allowed_fields';
    yield serializers.serialize(
      object.allowedFields,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApproveIssuerSchemaDto object, {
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
    required ApproveIssuerSchemaDtoBuilder result,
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
        case r'issuer_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.issuerId = valueDes;
          break;
        case r'allowed_fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.allowedFields.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApproveIssuerSchemaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApproveIssuerSchemaDtoBuilder();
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
