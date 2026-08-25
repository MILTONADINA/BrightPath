//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_create_broadcast_dto.g.dart';

/// CommCreateBroadcastDto
///
/// Properties:
/// * [message] - Broadcast message text
/// * [recipientType] - Recipient type (role or group)
/// * [filterIds] - Filter to specific IDs within the recipient type
@BuiltValue()
abstract class CommCreateBroadcastDto
    implements Built<CommCreateBroadcastDto, CommCreateBroadcastDtoBuilder> {
  /// Broadcast message text
  @BuiltValueField(wireName: r'message')
  String get message;

  /// Recipient type (role or group)
  @BuiltValueField(wireName: r'recipient_type')
  String get recipientType;

  /// Filter to specific IDs within the recipient type
  @BuiltValueField(wireName: r'filter_ids')
  BuiltList<String>? get filterIds;

  CommCreateBroadcastDto._();

  factory CommCreateBroadcastDto([
    void updates(CommCreateBroadcastDtoBuilder b),
  ]) = _$CommCreateBroadcastDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommCreateBroadcastDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommCreateBroadcastDto> get serializer =>
      _$CommCreateBroadcastDtoSerializer();
}

class _$CommCreateBroadcastDtoSerializer
    implements PrimitiveSerializer<CommCreateBroadcastDto> {
  @override
  final Iterable<Type> types = const [
    CommCreateBroadcastDto,
    _$CommCreateBroadcastDto,
  ];

  @override
  final String wireName = r'CommCreateBroadcastDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommCreateBroadcastDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'message';
    yield serializers.serialize(
      object.message,
      specifiedType: const FullType(String),
    );
    yield r'recipient_type';
    yield serializers.serialize(
      object.recipientType,
      specifiedType: const FullType(String),
    );
    if (object.filterIds != null) {
      yield r'filter_ids';
      yield serializers.serialize(
        object.filterIds,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CommCreateBroadcastDto object, {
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
    required CommCreateBroadcastDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        case r'recipient_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientType = valueDes;
          break;
        case r'filter_ids':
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommCreateBroadcastDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommCreateBroadcastDtoBuilder();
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
