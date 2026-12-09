//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_message_stats_response_dto.g.dart';

/// CommMessageStatsResponseDto
///
/// Properties:
/// * [sent] - Messages the caller sent (messages.sender_id = caller)
/// * [received] - Messages addressed to the caller and not deleted-for-them (message_recipients rows with deleted_at IS NULL)
/// * [unread] - Subset of `received` the caller has not opened (read_at IS NULL)
/// * [total] - sent + received
@BuiltValue()
abstract class CommMessageStatsResponseDto
    implements
        Built<CommMessageStatsResponseDto, CommMessageStatsResponseDtoBuilder> {
  /// Messages the caller sent (messages.sender_id = caller)
  @BuiltValueField(wireName: r'sent')
  num get sent;

  /// Messages addressed to the caller and not deleted-for-them (message_recipients rows with deleted_at IS NULL)
  @BuiltValueField(wireName: r'received')
  num get received;

  /// Subset of `received` the caller has not opened (read_at IS NULL)
  @BuiltValueField(wireName: r'unread')
  num get unread;

  /// sent + received
  @BuiltValueField(wireName: r'total')
  num get total;

  CommMessageStatsResponseDto._();

  factory CommMessageStatsResponseDto(
          [void updates(CommMessageStatsResponseDtoBuilder b)]) =
      _$CommMessageStatsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommMessageStatsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommMessageStatsResponseDto> get serializer =>
      _$CommMessageStatsResponseDtoSerializer();
}

class _$CommMessageStatsResponseDtoSerializer
    implements PrimitiveSerializer<CommMessageStatsResponseDto> {
  @override
  final Iterable<Type> types = const [
    CommMessageStatsResponseDto,
    _$CommMessageStatsResponseDto
  ];

  @override
  final String wireName = r'CommMessageStatsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommMessageStatsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'sent';
    yield serializers.serialize(
      object.sent,
      specifiedType: const FullType(num),
    );
    yield r'received';
    yield serializers.serialize(
      object.received,
      specifiedType: const FullType(num),
    );
    yield r'unread';
    yield serializers.serialize(
      object.unread,
      specifiedType: const FullType(num),
    );
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommMessageStatsResponseDto object, {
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
    required CommMessageStatsResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'sent':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.sent = valueDes;
          break;
        case r'received':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.received = valueDes;
          break;
        case r'unread':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.unread = valueDes;
          break;
        case r'total':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.total = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommMessageStatsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommMessageStatsResponseDtoBuilder();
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
