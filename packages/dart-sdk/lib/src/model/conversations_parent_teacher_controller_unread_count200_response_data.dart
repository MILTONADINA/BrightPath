//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conversations_parent_teacher_controller_unread_count200_response_data.g.dart';

/// ConversationsParentTeacherControllerUnreadCount200ResponseData
///
/// Properties:
/// * [count]
@BuiltValue()
abstract class ConversationsParentTeacherControllerUnreadCount200ResponseData
    implements
        Built<ConversationsParentTeacherControllerUnreadCount200ResponseData,
            ConversationsParentTeacherControllerUnreadCount200ResponseDataBuilder> {
  @BuiltValueField(wireName: r'count')
  num? get count;

  ConversationsParentTeacherControllerUnreadCount200ResponseData._();

  factory ConversationsParentTeacherControllerUnreadCount200ResponseData(
          [void updates(
              ConversationsParentTeacherControllerUnreadCount200ResponseDataBuilder
                  b)]) =
      _$ConversationsParentTeacherControllerUnreadCount200ResponseData;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          ConversationsParentTeacherControllerUnreadCount200ResponseDataBuilder
              b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
          ConversationsParentTeacherControllerUnreadCount200ResponseData>
      get serializer =>
          _$ConversationsParentTeacherControllerUnreadCount200ResponseDataSerializer();
}

class _$ConversationsParentTeacherControllerUnreadCount200ResponseDataSerializer
    implements
        PrimitiveSerializer<
            ConversationsParentTeacherControllerUnreadCount200ResponseData> {
  @override
  final Iterable<Type> types = const [
    ConversationsParentTeacherControllerUnreadCount200ResponseData,
    _$ConversationsParentTeacherControllerUnreadCount200ResponseData
  ];

  @override
  final String wireName =
      r'ConversationsParentTeacherControllerUnreadCount200ResponseData';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConversationsParentTeacherControllerUnreadCount200ResponseData object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.count != null) {
      yield r'count';
      yield serializers.serialize(
        object.count,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ConversationsParentTeacherControllerUnreadCount200ResponseData object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required ConversationsParentTeacherControllerUnreadCount200ResponseDataBuilder
        result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'count':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.count = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConversationsParentTeacherControllerUnreadCount200ResponseData deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        ConversationsParentTeacherControllerUnreadCount200ResponseDataBuilder();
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
