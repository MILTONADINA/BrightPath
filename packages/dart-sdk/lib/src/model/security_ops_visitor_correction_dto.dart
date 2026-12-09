//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_ops_visitor_correction_dto.g.dart';

/// SecurityOpsVisitorCorrectionDto
///
/// Properties:
/// * [intentId]
/// * [reason]
/// * [visitorName]
/// * [purpose]
/// * [hostName]
/// * [idDocumentNumber]
/// * [phone]
/// * [email]
@BuiltValue()
abstract class SecurityOpsVisitorCorrectionDto
    implements
        Built<
          SecurityOpsVisitorCorrectionDto,
          SecurityOpsVisitorCorrectionDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'visitor_name')
  String? get visitorName;

  @BuiltValueField(wireName: r'purpose')
  String? get purpose;

  @BuiltValueField(wireName: r'host_name')
  String? get hostName;

  @BuiltValueField(wireName: r'id_document_number')
  String? get idDocumentNumber;

  @BuiltValueField(wireName: r'phone')
  String? get phone;

  @BuiltValueField(wireName: r'email')
  String? get email;

  SecurityOpsVisitorCorrectionDto._();

  factory SecurityOpsVisitorCorrectionDto([
    void updates(SecurityOpsVisitorCorrectionDtoBuilder b),
  ]) = _$SecurityOpsVisitorCorrectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityOpsVisitorCorrectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityOpsVisitorCorrectionDto> get serializer =>
      _$SecurityOpsVisitorCorrectionDtoSerializer();
}

class _$SecurityOpsVisitorCorrectionDtoSerializer
    implements PrimitiveSerializer<SecurityOpsVisitorCorrectionDto> {
  @override
  final Iterable<Type> types = const [
    SecurityOpsVisitorCorrectionDto,
    _$SecurityOpsVisitorCorrectionDto,
  ];

  @override
  final String wireName = r'SecurityOpsVisitorCorrectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityOpsVisitorCorrectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.visitorName != null) {
      yield r'visitor_name';
      yield serializers.serialize(
        object.visitorName,
        specifiedType: const FullType(String),
      );
    }
    if (object.purpose != null) {
      yield r'purpose';
      yield serializers.serialize(
        object.purpose,
        specifiedType: const FullType(String),
      );
    }
    if (object.hostName != null) {
      yield r'host_name';
      yield serializers.serialize(
        object.hostName,
        specifiedType: const FullType(String),
      );
    }
    if (object.idDocumentNumber != null) {
      yield r'id_document_number';
      yield serializers.serialize(
        object.idDocumentNumber,
        specifiedType: const FullType(String),
      );
    }
    if (object.phone != null) {
      yield r'phone';
      yield serializers.serialize(
        object.phone,
        specifiedType: const FullType(String),
      );
    }
    if (object.email != null) {
      yield r'email';
      yield serializers.serialize(
        object.email,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityOpsVisitorCorrectionDto object, {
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
    required SecurityOpsVisitorCorrectionDtoBuilder result,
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
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'visitor_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.visitorName = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'host_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.hostName = valueDes;
          break;
        case r'id_document_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.idDocumentNumber = valueDes;
          break;
        case r'phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.phone = valueDes;
          break;
        case r'email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.email = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityOpsVisitorCorrectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityOpsVisitorCorrectionDtoBuilder();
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
