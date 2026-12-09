//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'approve_disclosure_policy_dto.g.dart';

/// ApproveDisclosurePolicyDto
///
/// Properties:
/// * [intentId] - Client idempotency key
/// * [issuerId]
/// * [disclosedRecognitionFields] - Award codes this issuer may publish on a transcript.
@BuiltValue()
abstract class ApproveDisclosurePolicyDto
    implements
        Built<ApproveDisclosurePolicyDto, ApproveDisclosurePolicyDtoBuilder> {
  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'issuer_id')
  String get issuerId;

  /// Award codes this issuer may publish on a transcript.
  @BuiltValueField(wireName: r'disclosed_recognition_fields')
  BuiltList<String> get disclosedRecognitionFields;

  ApproveDisclosurePolicyDto._();

  factory ApproveDisclosurePolicyDto([
    void updates(ApproveDisclosurePolicyDtoBuilder b),
  ]) = _$ApproveDisclosurePolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApproveDisclosurePolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApproveDisclosurePolicyDto> get serializer =>
      _$ApproveDisclosurePolicyDtoSerializer();
}

class _$ApproveDisclosurePolicyDtoSerializer
    implements PrimitiveSerializer<ApproveDisclosurePolicyDto> {
  @override
  final Iterable<Type> types = const [
    ApproveDisclosurePolicyDto,
    _$ApproveDisclosurePolicyDto,
  ];

  @override
  final String wireName = r'ApproveDisclosurePolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApproveDisclosurePolicyDto object, {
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
    yield r'disclosed_recognition_fields';
    yield serializers.serialize(
      object.disclosedRecognitionFields,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApproveDisclosurePolicyDto object, {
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
    required ApproveDisclosurePolicyDtoBuilder result,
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
        case r'disclosed_recognition_fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.disclosedRecognitionFields.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApproveDisclosurePolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApproveDisclosurePolicyDtoBuilder();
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
