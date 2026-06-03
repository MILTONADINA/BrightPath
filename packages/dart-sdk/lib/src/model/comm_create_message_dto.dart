//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_create_message_dto.g.dart';

/// CommCreateMessageDto
///
/// Properties:
/// * [recipientId] - Recipient user ID
/// * [subject] - Message subject
/// * [body] - Message body text
/// * [priority] - Message priority
@BuiltValue()
abstract class CommCreateMessageDto implements Built<CommCreateMessageDto, CommCreateMessageDtoBuilder> {
  /// Recipient user ID
  @BuiltValueField(wireName: r'recipient_id')
  String get recipientId;

  /// Message subject
  @BuiltValueField(wireName: r'subject')
  String get subject;

  /// Message body text
  @BuiltValueField(wireName: r'body')
  String get body;

  /// Message priority
  @BuiltValueField(wireName: r'priority')
  CommCreateMessageDtoPriorityEnum? get priority;
  // enum priorityEnum {  low,  normal,  high,  };

  CommCreateMessageDto._();

  factory CommCreateMessageDto([void updates(CommCreateMessageDtoBuilder b)]) = _$CommCreateMessageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommCreateMessageDtoBuilder b) => b
      ..priority = CommCreateMessageDtoPriorityEnum.valueOf('normal');

  @BuiltValueSerializer(custom: true)
  static Serializer<CommCreateMessageDto> get serializer => _$CommCreateMessageDtoSerializer();
}

class _$CommCreateMessageDtoSerializer implements PrimitiveSerializer<CommCreateMessageDto> {
  @override
  final Iterable<Type> types = const [CommCreateMessageDto, _$CommCreateMessageDto];

  @override
  final String wireName = r'CommCreateMessageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommCreateMessageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'recipient_id';
    yield serializers.serialize(
      object.recipientId,
      specifiedType: const FullType(String),
    );
    yield r'subject';
    yield serializers.serialize(
      object.subject,
      specifiedType: const FullType(String),
    );
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(String),
    );
    if (object.priority != null) {
      yield r'priority';
      yield serializers.serialize(
        object.priority,
        specifiedType: const FullType(CommCreateMessageDtoPriorityEnum),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CommCreateMessageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CommCreateMessageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'recipient_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.recipientId = valueDes;
          break;
        case r'subject':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.subject = valueDes;
          break;
        case r'body':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.body = valueDes;
          break;
        case r'priority':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CommCreateMessageDtoPriorityEnum),
          ) as CommCreateMessageDtoPriorityEnum;
          result.priority = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommCreateMessageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommCreateMessageDtoBuilder();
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

class CommCreateMessageDtoPriorityEnum extends EnumClass {

  /// Message priority
  @BuiltValueEnumConst(wireName: r'low')
  static const CommCreateMessageDtoPriorityEnum low = _$commCreateMessageDtoPriorityEnum_low;
  /// Message priority
  @BuiltValueEnumConst(wireName: r'normal')
  static const CommCreateMessageDtoPriorityEnum normal = _$commCreateMessageDtoPriorityEnum_normal;
  /// Message priority
  @BuiltValueEnumConst(wireName: r'high')
  static const CommCreateMessageDtoPriorityEnum high = _$commCreateMessageDtoPriorityEnum_high;

  static Serializer<CommCreateMessageDtoPriorityEnum> get serializer => _$commCreateMessageDtoPriorityEnumSerializer;

  const CommCreateMessageDtoPriorityEnum._(String name): super(name);

  static BuiltSet<CommCreateMessageDtoPriorityEnum> get values => _$commCreateMessageDtoPriorityEnumValues;
  static CommCreateMessageDtoPriorityEnum valueOf(String name) => _$commCreateMessageDtoPriorityEnumValueOf(name);
}

