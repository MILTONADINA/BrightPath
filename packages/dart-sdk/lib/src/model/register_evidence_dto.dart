//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'register_evidence_dto.g.dart';

/// RegisterEvidenceDto
///
/// Properties:
/// * [intentId] - Client-generated intent id; a replay with it yields one item
/// * [referenceType] - Typed reference class of the evidence
/// * [objectDigest] - SHA-256 hex digest of the evidence object
@BuiltValue()
abstract class RegisterEvidenceDto
    implements Built<RegisterEvidenceDto, RegisterEvidenceDtoBuilder> {
  /// Client-generated intent id; a replay with it yields one item
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Typed reference class of the evidence
  @BuiltValueField(wireName: r'reference_type')
  RegisterEvidenceDtoReferenceTypeEnum get referenceType;
  // enum referenceTypeEnum {  document,  image,  statement_reference,  other,  };

  /// SHA-256 hex digest of the evidence object
  @BuiltValueField(wireName: r'object_digest')
  String get objectDigest;

  RegisterEvidenceDto._();

  factory RegisterEvidenceDto([void updates(RegisterEvidenceDtoBuilder b)]) =
      _$RegisterEvidenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RegisterEvidenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RegisterEvidenceDto> get serializer =>
      _$RegisterEvidenceDtoSerializer();
}

class _$RegisterEvidenceDtoSerializer
    implements PrimitiveSerializer<RegisterEvidenceDto> {
  @override
  final Iterable<Type> types = const [
    RegisterEvidenceDto,
    _$RegisterEvidenceDto,
  ];

  @override
  final String wireName = r'RegisterEvidenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RegisterEvidenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reference_type';
    yield serializers.serialize(
      object.referenceType,
      specifiedType: const FullType(RegisterEvidenceDtoReferenceTypeEnum),
    );
    yield r'object_digest';
    yield serializers.serialize(
      object.objectDigest,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RegisterEvidenceDto object, {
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
    required RegisterEvidenceDtoBuilder result,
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
        case r'reference_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RegisterEvidenceDtoReferenceTypeEnum,
                    ),
                  )
                  as RegisterEvidenceDtoReferenceTypeEnum;
          result.referenceType = valueDes;
          break;
        case r'object_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.objectDigest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RegisterEvidenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RegisterEvidenceDtoBuilder();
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

class RegisterEvidenceDtoReferenceTypeEnum extends EnumClass {
  /// Typed reference class of the evidence
  @BuiltValueEnumConst(wireName: r'document')
  static const RegisterEvidenceDtoReferenceTypeEnum document =
      _$registerEvidenceDtoReferenceTypeEnum_document;

  /// Typed reference class of the evidence
  @BuiltValueEnumConst(wireName: r'image')
  static const RegisterEvidenceDtoReferenceTypeEnum image =
      _$registerEvidenceDtoReferenceTypeEnum_image;

  /// Typed reference class of the evidence
  @BuiltValueEnumConst(wireName: r'statement_reference')
  static const RegisterEvidenceDtoReferenceTypeEnum statementReference =
      _$registerEvidenceDtoReferenceTypeEnum_statementReference;

  /// Typed reference class of the evidence
  @BuiltValueEnumConst(wireName: r'other')
  static const RegisterEvidenceDtoReferenceTypeEnum other =
      _$registerEvidenceDtoReferenceTypeEnum_other;

  static Serializer<RegisterEvidenceDtoReferenceTypeEnum> get serializer =>
      _$registerEvidenceDtoReferenceTypeEnumSerializer;

  const RegisterEvidenceDtoReferenceTypeEnum._(String name) : super(name);

  static BuiltSet<RegisterEvidenceDtoReferenceTypeEnum> get values =>
      _$registerEvidenceDtoReferenceTypeEnumValues;
  static RegisterEvidenceDtoReferenceTypeEnum valueOf(String name) =>
      _$registerEvidenceDtoReferenceTypeEnumValueOf(name);
}
