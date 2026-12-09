//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'send_bulk_sms_dto.g.dart';

/// SendBulkSmsDto
///
/// Properties:
/// * [recipientType] - Type of recipient group
/// * [message] - SMS message content (max 1600 chars)
/// * [filterIds] - Filter identifiers for the recipient group (max 200 UUIDs)
/// * [intent] - Broadcast intent; routine sends fail closed if consent cannot be verified
@BuiltValue()
abstract class SendBulkSmsDto
    implements Built<SendBulkSmsDto, SendBulkSmsDtoBuilder> {
  /// Type of recipient group
  @BuiltValueField(wireName: r'recipientType')
  SendBulkSmsDtoRecipientTypeEnum get recipientType;
  // enum recipientTypeEnum {  all_parents,  class,  grade_level,  custom,  };

  /// SMS message content (max 1600 chars)
  @BuiltValueField(wireName: r'message')
  String get message;

  /// Filter identifiers for the recipient group (max 200 UUIDs)
  @BuiltValueField(wireName: r'filterIds')
  BuiltList<String>? get filterIds;

  /// Broadcast intent; routine sends fail closed if consent cannot be verified
  @BuiltValueField(wireName: r'intent')
  SendBulkSmsDtoIntentEnum? get intent;
  // enum intentEnum {  routine,  emergency,  };

  SendBulkSmsDto._();

  factory SendBulkSmsDto([void updates(SendBulkSmsDtoBuilder b)]) =
      _$SendBulkSmsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SendBulkSmsDtoBuilder b) =>
      b..intent = SendBulkSmsDtoIntentEnum.valueOf('routine');

  @BuiltValueSerializer(custom: true)
  static Serializer<SendBulkSmsDto> get serializer =>
      _$SendBulkSmsDtoSerializer();
}

class _$SendBulkSmsDtoSerializer
    implements PrimitiveSerializer<SendBulkSmsDto> {
  @override
  final Iterable<Type> types = const [SendBulkSmsDto, _$SendBulkSmsDto];

  @override
  final String wireName = r'SendBulkSmsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SendBulkSmsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'recipientType';
    yield serializers.serialize(
      object.recipientType,
      specifiedType: const FullType(SendBulkSmsDtoRecipientTypeEnum),
    );
    yield r'message';
    yield serializers.serialize(
      object.message,
      specifiedType: const FullType(String),
    );
    if (object.filterIds != null) {
      yield r'filterIds';
      yield serializers.serialize(
        object.filterIds,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.intent != null) {
      yield r'intent';
      yield serializers.serialize(
        object.intent,
        specifiedType: const FullType(SendBulkSmsDtoIntentEnum),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SendBulkSmsDto object, {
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
    required SendBulkSmsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'recipientType':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SendBulkSmsDtoRecipientTypeEnum,
                    ),
                  )
                  as SendBulkSmsDtoRecipientTypeEnum;
          result.recipientType = valueDes;
          break;
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        case r'filterIds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.filterIds.replace(valueDes);
          break;
        case r'intent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(SendBulkSmsDtoIntentEnum),
                  )
                  as SendBulkSmsDtoIntentEnum;
          result.intent = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SendBulkSmsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SendBulkSmsDtoBuilder();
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

class SendBulkSmsDtoRecipientTypeEnum extends EnumClass {
  /// Type of recipient group
  @BuiltValueEnumConst(wireName: r'all_parents')
  static const SendBulkSmsDtoRecipientTypeEnum allParents =
      _$sendBulkSmsDtoRecipientTypeEnum_allParents;

  /// Type of recipient group
  @BuiltValueEnumConst(wireName: r'class')
  static const SendBulkSmsDtoRecipientTypeEnum class_ =
      _$sendBulkSmsDtoRecipientTypeEnum_class_;

  /// Type of recipient group
  @BuiltValueEnumConst(wireName: r'grade_level')
  static const SendBulkSmsDtoRecipientTypeEnum gradeLevel =
      _$sendBulkSmsDtoRecipientTypeEnum_gradeLevel;

  /// Type of recipient group
  @BuiltValueEnumConst(wireName: r'custom')
  static const SendBulkSmsDtoRecipientTypeEnum custom =
      _$sendBulkSmsDtoRecipientTypeEnum_custom;

  static Serializer<SendBulkSmsDtoRecipientTypeEnum> get serializer =>
      _$sendBulkSmsDtoRecipientTypeEnumSerializer;

  const SendBulkSmsDtoRecipientTypeEnum._(String name) : super(name);

  static BuiltSet<SendBulkSmsDtoRecipientTypeEnum> get values =>
      _$sendBulkSmsDtoRecipientTypeEnumValues;
  static SendBulkSmsDtoRecipientTypeEnum valueOf(String name) =>
      _$sendBulkSmsDtoRecipientTypeEnumValueOf(name);
}

class SendBulkSmsDtoIntentEnum extends EnumClass {
  /// Broadcast intent; routine sends fail closed if consent cannot be verified
  @BuiltValueEnumConst(wireName: r'routine')
  static const SendBulkSmsDtoIntentEnum routine =
      _$sendBulkSmsDtoIntentEnum_routine;

  /// Broadcast intent; routine sends fail closed if consent cannot be verified
  @BuiltValueEnumConst(wireName: r'emergency')
  static const SendBulkSmsDtoIntentEnum emergency =
      _$sendBulkSmsDtoIntentEnum_emergency;

  static Serializer<SendBulkSmsDtoIntentEnum> get serializer =>
      _$sendBulkSmsDtoIntentEnumSerializer;

  const SendBulkSmsDtoIntentEnum._(String name) : super(name);

  static BuiltSet<SendBulkSmsDtoIntentEnum> get values =>
      _$sendBulkSmsDtoIntentEnumValues;
  static SendBulkSmsDtoIntentEnum valueOf(String name) =>
      _$sendBulkSmsDtoIntentEnumValueOf(name);
}
