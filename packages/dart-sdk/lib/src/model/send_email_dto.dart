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
/// * [to] - Primary recipient
/// * [subject] - Email subject
/// * [htmlContent] - HTML body
/// * [textContent] - Plain-text body
/// * [cc]
/// * [bcc]
/// * [replyTo] - Reply-To address
@BuiltValue()
abstract class SendEmailDto
    implements Built<SendEmailDto, SendEmailDtoBuilder> {
  /// Primary recipient
  @BuiltValueField(wireName: r'to')
  String get to;

  /// Email subject
  @BuiltValueField(wireName: r'subject')
  String get subject;

  /// HTML body
  @BuiltValueField(wireName: r'htmlContent')
  String get htmlContent;

  /// Plain-text body
  @BuiltValueField(wireName: r'textContent')
  String? get textContent;

  @BuiltValueField(wireName: r'cc')
  BuiltList<String>? get cc;

  @BuiltValueField(wireName: r'bcc')
  BuiltList<String>? get bcc;

  /// Reply-To address
  @BuiltValueField(wireName: r'replyTo')
  String? get replyTo;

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
    yield r'to';
    yield serializers.serialize(
      object.to,
      specifiedType: const FullType(String),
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
    if (object.cc != null) {
      yield r'cc';
      yield serializers.serialize(
        object.cc,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.bcc != null) {
      yield r'bcc';
      yield serializers.serialize(
        object.bcc,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.replyTo != null) {
      yield r'replyTo';
      yield serializers.serialize(
        object.replyTo,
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
        case r'to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.to = valueDes;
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
        case r'cc':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.cc.replace(valueDes);
          break;
        case r'bcc':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.bcc.replace(valueDes);
          break;
        case r'replyTo':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.replyTo = valueDes;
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
