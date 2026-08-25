//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sms_recipient_dto.g.dart';

/// SmsRecipientDto
///
/// Properties:
/// * [phone] - Recipient phone number
/// * [name] - Recipient name
@BuiltValue()
abstract class SmsRecipientDto
    implements Built<SmsRecipientDto, SmsRecipientDtoBuilder> {
  /// Recipient phone number
  @BuiltValueField(wireName: r'phone')
  String get phone;

  /// Recipient name
  @BuiltValueField(wireName: r'name')
  String? get name;

  SmsRecipientDto._();

  factory SmsRecipientDto([void updates(SmsRecipientDtoBuilder b)]) =
      _$SmsRecipientDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SmsRecipientDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SmsRecipientDto> get serializer =>
      _$SmsRecipientDtoSerializer();
}

class _$SmsRecipientDtoSerializer
    implements PrimitiveSerializer<SmsRecipientDto> {
  @override
  final Iterable<Type> types = const [SmsRecipientDto, _$SmsRecipientDto];

  @override
  final String wireName = r'SmsRecipientDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SmsRecipientDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'phone';
    yield serializers.serialize(
      object.phone,
      specifiedType: const FullType(String),
    );
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SmsRecipientDto object, {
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
    required SmsRecipientDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.phone = valueDes;
          break;
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SmsRecipientDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SmsRecipientDtoBuilder();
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
