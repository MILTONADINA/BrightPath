//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ops_signal_inventory_view.g.dart';

/// OpsSignalInventoryView
///
/// Properties:
/// * [id]
/// * [inventoryType]
/// * [journey]
/// * [signalName]
/// * [status]
/// * [requestDigest]
/// * [createdAt]
@BuiltValue()
abstract class OpsSignalInventoryView
    implements Built<OpsSignalInventoryView, OpsSignalInventoryViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'inventory_type')
  String get inventoryType;

  @BuiltValueField(wireName: r'journey')
  String get journey;

  @BuiltValueField(wireName: r'signal_name')
  String get signalName;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'request_digest')
  String get requestDigest;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  OpsSignalInventoryView._();

  factory OpsSignalInventoryView([
    void updates(OpsSignalInventoryViewBuilder b),
  ]) = _$OpsSignalInventoryView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OpsSignalInventoryViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OpsSignalInventoryView> get serializer =>
      _$OpsSignalInventoryViewSerializer();
}

class _$OpsSignalInventoryViewSerializer
    implements PrimitiveSerializer<OpsSignalInventoryView> {
  @override
  final Iterable<Type> types = const [
    OpsSignalInventoryView,
    _$OpsSignalInventoryView,
  ];

  @override
  final String wireName = r'OpsSignalInventoryView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OpsSignalInventoryView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'inventory_type';
    yield serializers.serialize(
      object.inventoryType,
      specifiedType: const FullType(String),
    );
    yield r'journey';
    yield serializers.serialize(
      object.journey,
      specifiedType: const FullType(String),
    );
    yield r'signal_name';
    yield serializers.serialize(
      object.signalName,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'request_digest';
    yield serializers.serialize(
      object.requestDigest,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OpsSignalInventoryView object, {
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
    required OpsSignalInventoryViewBuilder result,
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
        case r'inventory_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.inventoryType = valueDes;
          break;
        case r'journey':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.journey = valueDes;
          break;
        case r'signal_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.signalName = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'request_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestDigest = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OpsSignalInventoryView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OpsSignalInventoryViewBuilder();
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
