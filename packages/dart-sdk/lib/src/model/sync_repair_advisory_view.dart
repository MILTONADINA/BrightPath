//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sync_repair_advisory_view.g.dart';

/// SyncRepairAdvisoryView
///
/// Properties:
/// * [advisoryId]
/// * [intentId]
/// * [repairKind]
/// * [unsyncedCount]
/// * [disclosedRpo]
/// * [acknowledgedAt]
/// * [recoveryOfLostBytes]
@BuiltValue()
abstract class SyncRepairAdvisoryView
    implements Built<SyncRepairAdvisoryView, SyncRepairAdvisoryViewBuilder> {
  @BuiltValueField(wireName: r'advisory_id')
  String get advisoryId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'repair_kind')
  String get repairKind;

  @BuiltValueField(wireName: r'unsynced_count')
  int get unsyncedCount;

  @BuiltValueField(wireName: r'disclosed_rpo')
  String get disclosedRpo;

  @BuiltValueField(wireName: r'acknowledged_at')
  DateTime get acknowledgedAt;

  @BuiltValueField(wireName: r'recovery_of_lost_bytes')
  SyncRepairAdvisoryViewRecoveryOfLostBytesEnum get recoveryOfLostBytes;
  // enum recoveryOfLostBytesEnum {  NOT_CLAIMED,  };

  SyncRepairAdvisoryView._();

  factory SyncRepairAdvisoryView([
    void updates(SyncRepairAdvisoryViewBuilder b),
  ]) = _$SyncRepairAdvisoryView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SyncRepairAdvisoryViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SyncRepairAdvisoryView> get serializer =>
      _$SyncRepairAdvisoryViewSerializer();
}

class _$SyncRepairAdvisoryViewSerializer
    implements PrimitiveSerializer<SyncRepairAdvisoryView> {
  @override
  final Iterable<Type> types = const [
    SyncRepairAdvisoryView,
    _$SyncRepairAdvisoryView,
  ];

  @override
  final String wireName = r'SyncRepairAdvisoryView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SyncRepairAdvisoryView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'advisory_id';
    yield serializers.serialize(
      object.advisoryId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'repair_kind';
    yield serializers.serialize(
      object.repairKind,
      specifiedType: const FullType(String),
    );
    yield r'unsynced_count';
    yield serializers.serialize(
      object.unsyncedCount,
      specifiedType: const FullType(int),
    );
    yield r'disclosed_rpo';
    yield serializers.serialize(
      object.disclosedRpo,
      specifiedType: const FullType(String),
    );
    yield r'acknowledged_at';
    yield serializers.serialize(
      object.acknowledgedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'recovery_of_lost_bytes';
    yield serializers.serialize(
      object.recoveryOfLostBytes,
      specifiedType: const FullType(
        SyncRepairAdvisoryViewRecoveryOfLostBytesEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SyncRepairAdvisoryView object, {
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
    required SyncRepairAdvisoryViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'advisory_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.advisoryId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'repair_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.repairKind = valueDes;
          break;
        case r'unsynced_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.unsyncedCount = valueDes;
          break;
        case r'disclosed_rpo':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.disclosedRpo = valueDes;
          break;
        case r'acknowledged_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.acknowledgedAt = valueDes;
          break;
        case r'recovery_of_lost_bytes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SyncRepairAdvisoryViewRecoveryOfLostBytesEnum,
                    ),
                  )
                  as SyncRepairAdvisoryViewRecoveryOfLostBytesEnum;
          result.recoveryOfLostBytes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SyncRepairAdvisoryView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SyncRepairAdvisoryViewBuilder();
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

class SyncRepairAdvisoryViewRecoveryOfLostBytesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NOT_CLAIMED')
  static const SyncRepairAdvisoryViewRecoveryOfLostBytesEnum NOT_CLAIMED =
      _$syncRepairAdvisoryViewRecoveryOfLostBytesEnum_NOT_CLAIMED;

  static Serializer<SyncRepairAdvisoryViewRecoveryOfLostBytesEnum>
  get serializer => _$syncRepairAdvisoryViewRecoveryOfLostBytesEnumSerializer;

  const SyncRepairAdvisoryViewRecoveryOfLostBytesEnum._(String name)
    : super(name);

  static BuiltSet<SyncRepairAdvisoryViewRecoveryOfLostBytesEnum> get values =>
      _$syncRepairAdvisoryViewRecoveryOfLostBytesEnumValues;
  static SyncRepairAdvisoryViewRecoveryOfLostBytesEnum valueOf(String name) =>
      _$syncRepairAdvisoryViewRecoveryOfLostBytesEnumValueOf(name);
}
