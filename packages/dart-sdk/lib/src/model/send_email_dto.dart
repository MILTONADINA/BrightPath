//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'send_email_dto.g.dart';

/// SendEmailDto
///
/// Properties:
/// * [recipientId] - Authoritative recipient profile
/// * [recipientType]
/// * [subject] - Email subject
/// * [htmlContent] - HTML body
/// * [textContent] - Plain-text body
@BuiltValue()
abstract class SendEmailDto
    implements Built<SendEmailDto, SendEmailDtoBuilder> {
  /// Authoritative recipient profile
  @BuiltValueField(wireName: r'recipient_id')
  String get recipientId;

  @BuiltValueField(wireName: r'recipient_type')
  SendEmailDtoRecipientTypeEnum get recipientType;
  // enum recipientTypeEnum {  student,  parent,  staff,  };

  /// Email subject
  @BuiltValueField(wireName: r'subject')
  String get subject;

  /// HTML body
  @BuiltValueField(wireName: r'htmlContent')
  String get htmlContent;

  /// Plain-text body
  @BuiltValueField(wireName: r'textContent')
  String? get textContent;

  SendEmailDto._();

  factory SendEmailDto([void updates(SendEmailDtoBuilder b)]) = _$SendEmailDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SendEmailDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SendEmailDto> get serializer => _$SendEmailDtoSerializer();
}

class _$SendEmailDtoSerializer implements PrimitiveSerializer<SendEmailDto> {
  @override
  final Iterable<Type> types = const [SendEmailDto, _$SendEmailDto];

  @override
  final String wireName = r'SendEmailDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SendEmailDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'recipient_id';
    yield serializers.serialize(
      object.recipientId,
      specifiedType: const FullType(String),
    );
    yield r'recipient_type';
    yield serializers.serialize(
      object.recipientType,
      specifiedType: const FullType(SendEmailDtoRecipientTypeEnum),
    );
    yield r'subject';
    yield serializers.serialize(
      object.subject,
      specifiedType: const FullType(String),
    );
    yield r'htmlContent';
    yield serializers.serialize(
      object.htmlContent,
      specifiedType: const FullType(String),
    );
    if (object.textContent != null) {
      yield r'textContent';
      yield serializers.serialize(
        object.textContent,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SendEmailDto object, {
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
    required SendEmailDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'recipient_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientId = valueDes;
          break;
        case r'recipient_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SendEmailDtoRecipientTypeEnum,
                    ),
                  )
                  as SendEmailDtoRecipientTypeEnum;
          result.recipientType = valueDes;
          break;
        case r'subject':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subject = valueDes;
          break;
        case r'htmlContent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.htmlContent = valueDes;
          break;
        case r'textContent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.textContent = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SendEmailDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SendEmailDtoBuilder();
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

class SendEmailDtoRecipientTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'student')
  static const SendEmailDtoRecipientTypeEnum student =
      _$sendEmailDtoRecipientTypeEnum_student;
  @BuiltValueEnumConst(wireName: r'parent')
  static const SendEmailDtoRecipientTypeEnum parent =
      _$sendEmailDtoRecipientTypeEnum_parent;
  @BuiltValueEnumConst(wireName: r'staff')
  static const SendEmailDtoRecipientTypeEnum staff =
      _$sendEmailDtoRecipientTypeEnum_staff;

  static Serializer<SendEmailDtoRecipientTypeEnum> get serializer =>
      _$sendEmailDtoRecipientTypeEnumSerializer;

  const SendEmailDtoRecipientTypeEnum._(String name) : super(name);

  static BuiltSet<SendEmailDtoRecipientTypeEnum> get values =>
      _$sendEmailDtoRecipientTypeEnumValues;
  static SendEmailDtoRecipientTypeEnum valueOf(String name) =>
      _$sendEmailDtoRecipientTypeEnumValueOf(name);
}
