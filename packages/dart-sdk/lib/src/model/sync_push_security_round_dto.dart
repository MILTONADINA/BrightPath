//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sync_push_security_round_dto.g.dart';

/// SyncPushSecurityRoundDto
///
/// Properties:
/// * [id] - Client-generated round UUID
/// * [checkpoint]
/// * [roundTime] - When the checkpoint was actually patrolled (ISO8601), captured on-device. Without it an offline round replays with round_time = now() at SYNC time, mis-ordering rounds/today and the activity log.
/// * [status]
/// * [notes]
/// * [baseUpdatedAt] - Client's last-known server updated_at (ISO8601)
@BuiltValue()
abstract class SyncPushSecurityRoundDto
    implements
        Built<SyncPushSecurityRoundDto, SyncPushSecurityRoundDtoBuilder> {
  /// Client-generated round UUID
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'checkpoint')
  String get checkpoint;

  /// When the checkpoint was actually patrolled (ISO8601), captured on-device. Without it an offline round replays with round_time = now() at SYNC time, mis-ordering rounds/today and the activity log.
  @BuiltValueField(wireName: r'round_time')
  String? get roundTime;

  @BuiltValueField(wireName: r'status')
  SyncPushSecurityRoundDtoStatusEnum? get status;
  // enum statusEnum {  clear,  issue,  };

  @BuiltValueField(wireName: r'notes')
  String? get notes;

  /// Client's last-known server updated_at (ISO8601)
  @BuiltValueField(wireName: r'_base_updated_at')
  String? get baseUpdatedAt;

  SyncPushSecurityRoundDto._();

  factory SyncPushSecurityRoundDto([
    void updates(SyncPushSecurityRoundDtoBuilder b),
  ]) = _$SyncPushSecurityRoundDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SyncPushSecurityRoundDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SyncPushSecurityRoundDto> get serializer =>
      _$SyncPushSecurityRoundDtoSerializer();
}

class _$SyncPushSecurityRoundDtoSerializer
    implements PrimitiveSerializer<SyncPushSecurityRoundDto> {
  @override
  final Iterable<Type> types = const [
    SyncPushSecurityRoundDto,
    _$SyncPushSecurityRoundDto,
  ];

  @override
  final String wireName = r'SyncPushSecurityRoundDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SyncPushSecurityRoundDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'checkpoint';
    yield serializers.serialize(
      object.checkpoint,
      specifiedType: const FullType(String),
    );
    if (object.roundTime != null) {
      yield r'round_time';
      yield serializers.serialize(
        object.roundTime,
        specifiedType: const FullType(String),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(SyncPushSecurityRoundDtoStatusEnum),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
    if (object.baseUpdatedAt != null) {
      yield r'_base_updated_at';
      yield serializers.serialize(
        object.baseUpdatedAt,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SyncPushSecurityRoundDto object, {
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
    required SyncPushSecurityRoundDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'checkpoint':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.checkpoint = valueDes;
          break;
        case r'round_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.roundTime = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SyncPushSecurityRoundDtoStatusEnum,
                    ),
                  )
                  as SyncPushSecurityRoundDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        case r'_base_updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.baseUpdatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SyncPushSecurityRoundDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SyncPushSecurityRoundDtoBuilder();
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

class SyncPushSecurityRoundDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'clear')
  static const SyncPushSecurityRoundDtoStatusEnum clear =
      _$syncPushSecurityRoundDtoStatusEnum_clear;
  @BuiltValueEnumConst(wireName: r'issue')
  static const SyncPushSecurityRoundDtoStatusEnum issue =
      _$syncPushSecurityRoundDtoStatusEnum_issue;

  static Serializer<SyncPushSecurityRoundDtoStatusEnum> get serializer =>
      _$syncPushSecurityRoundDtoStatusEnumSerializer;

  const SyncPushSecurityRoundDtoStatusEnum._(String name) : super(name);

  static BuiltSet<SyncPushSecurityRoundDtoStatusEnum> get values =>
      _$syncPushSecurityRoundDtoStatusEnumValues;
  static SyncPushSecurityRoundDtoStatusEnum valueOf(String name) =>
      _$syncPushSecurityRoundDtoStatusEnumValueOf(name);
}
