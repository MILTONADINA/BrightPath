//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/comm_outbox_audience_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_dispatch_response_dto.g.dart';

/// CommDispatchResponseDto
///
/// Properties:
/// * [messageId]
/// * [intentId]
/// * [replayed] - True when this intent was accepted earlier and is replayed
/// * [audience]
/// * [operationRefs] - One recipient operation id per recipient and channel
@BuiltValue()
abstract class CommDispatchResponseDto
    implements Built<CommDispatchResponseDto, CommDispatchResponseDtoBuilder> {
  @BuiltValueField(wireName: r'message_id')
  String get messageId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// True when this intent was accepted earlier and is replayed
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  @BuiltValueField(wireName: r'audience')
  CommOutboxAudienceDto get audience;

  /// One recipient operation id per recipient and channel
  @BuiltValueField(wireName: r'operation_refs')
  BuiltList<String> get operationRefs;

  CommDispatchResponseDto._();

  factory CommDispatchResponseDto(
          [void updates(CommDispatchResponseDtoBuilder b)]) =
      _$CommDispatchResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommDispatchResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommDispatchResponseDto> get serializer =>
      _$CommDispatchResponseDtoSerializer();
}

class _$CommDispatchResponseDtoSerializer
    implements PrimitiveSerializer<CommDispatchResponseDto> {
  @override
  final Iterable<Type> types = const [
    CommDispatchResponseDto,
    _$CommDispatchResponseDto
  ];

  @override
  final String wireName = r'CommDispatchResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommDispatchResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'message_id';
    yield serializers.serialize(
      object.messageId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(CommOutboxAudienceDto),
    );
    yield r'operation_refs';
    yield serializers.serialize(
      object.operationRefs,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommDispatchResponseDto object, {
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
    required CommDispatchResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'message_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.messageId = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'replayed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.replayed = valueDes;
          break;
        case r'audience':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CommOutboxAudienceDto),
          ) as CommOutboxAudienceDto;
          result.audience.replace(valueDes);
          break;
        case r'operation_refs':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.operationRefs.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommDispatchResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommDispatchResponseDtoBuilder();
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
