//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'send_report_card_dto.g.dart';

/// SendReportCardDto
///
/// Properties:
/// * [studentId] - Student UUID
/// * [termId] - Term UUID
/// * [recipientEmail] - Recipient email address
/// * [recipientName] - Recipient display name
@BuiltValue()
abstract class SendReportCardDto
    implements Built<SendReportCardDto, SendReportCardDtoBuilder> {
  /// Student UUID
  @BuiltValueField(wireName: r'studentId')
  String get studentId;

  /// Term UUID
  @BuiltValueField(wireName: r'termId')
  String get termId;

  /// Recipient email address
  @BuiltValueField(wireName: r'recipientEmail')
  String get recipientEmail;

  /// Recipient display name
  @BuiltValueField(wireName: r'recipientName')
  String? get recipientName;

  SendReportCardDto._();

  factory SendReportCardDto([void updates(SendReportCardDtoBuilder b)]) =
      _$SendReportCardDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SendReportCardDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SendReportCardDto> get serializer =>
      _$SendReportCardDtoSerializer();
}

class _$SendReportCardDtoSerializer
    implements PrimitiveSerializer<SendReportCardDto> {
  @override
  final Iterable<Type> types = const [SendReportCardDto, _$SendReportCardDto];

  @override
  final String wireName = r'SendReportCardDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SendReportCardDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'studentId';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'termId';
    yield serializers.serialize(
      object.termId,
      specifiedType: const FullType(String),
    );
    yield r'recipientEmail';
    yield serializers.serialize(
      object.recipientEmail,
      specifiedType: const FullType(String),
    );
    if (object.recipientName != null) {
      yield r'recipientName';
      yield serializers.serialize(
        object.recipientName,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SendReportCardDto object, {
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
    required SendReportCardDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'studentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'termId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.termId = valueDes;
          break;
        case r'recipientEmail':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientEmail = valueDes;
          break;
        case r'recipientName':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SendReportCardDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SendReportCardDtoBuilder();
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
