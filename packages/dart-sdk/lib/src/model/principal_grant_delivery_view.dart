//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'principal_grant_delivery_view.g.dart';

/// PrincipalGrantDeliveryView
///
/// Properties:
/// * [id]
/// * [grantId]
/// * [channel]
/// * [state]
/// * [failureCode]
/// * [attemptedAt]
@BuiltValue()
abstract class PrincipalGrantDeliveryView
    implements
        Built<PrincipalGrantDeliveryView, PrincipalGrantDeliveryViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'grant_id')
  String get grantId;

  @BuiltValueField(wireName: r'channel')
  String get channel;

  @BuiltValueField(wireName: r'state')
  PrincipalGrantDeliveryViewStateEnum get state;
  // enum stateEnum {  PENDING,  SENT,  FAILED,  };

  @BuiltValueField(wireName: r'failure_code')
  String? get failureCode;

  @BuiltValueField(wireName: r'attempted_at')
  DateTime? get attemptedAt;

  PrincipalGrantDeliveryView._();

  factory PrincipalGrantDeliveryView([
    void updates(PrincipalGrantDeliveryViewBuilder b),
  ]) = _$PrincipalGrantDeliveryView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrincipalGrantDeliveryViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrincipalGrantDeliveryView> get serializer =>
      _$PrincipalGrantDeliveryViewSerializer();
}

class _$PrincipalGrantDeliveryViewSerializer
    implements PrimitiveSerializer<PrincipalGrantDeliveryView> {
  @override
  final Iterable<Type> types = const [
    PrincipalGrantDeliveryView,
    _$PrincipalGrantDeliveryView,
  ];

  @override
  final String wireName = r'PrincipalGrantDeliveryView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrincipalGrantDeliveryView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'grant_id';
    yield serializers.serialize(
      object.grantId,
      specifiedType: const FullType(String),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(PrincipalGrantDeliveryViewStateEnum),
    );
    yield r'failure_code';
    yield object.failureCode == null
        ? null
        : serializers.serialize(
            object.failureCode,
            specifiedType: const FullType.nullable(String),
          );
    yield r'attempted_at';
    yield object.attemptedAt == null
        ? null
        : serializers.serialize(
            object.attemptedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrincipalGrantDeliveryView object, {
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
    required PrincipalGrantDeliveryViewBuilder result,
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
        case r'grant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.grantId = valueDes;
          break;
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.channel = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrincipalGrantDeliveryViewStateEnum,
                    ),
                  )
                  as PrincipalGrantDeliveryViewStateEnum;
          result.state = valueDes;
          break;
        case r'failure_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.failureCode = valueDes;
          break;
        case r'attempted_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.attemptedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrincipalGrantDeliveryView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrincipalGrantDeliveryViewBuilder();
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

class PrincipalGrantDeliveryViewStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PENDING')
  static const PrincipalGrantDeliveryViewStateEnum PENDING =
      _$principalGrantDeliveryViewStateEnum_PENDING;
  @BuiltValueEnumConst(wireName: r'SENT')
  static const PrincipalGrantDeliveryViewStateEnum SENT =
      _$principalGrantDeliveryViewStateEnum_SENT;
  @BuiltValueEnumConst(wireName: r'FAILED')
  static const PrincipalGrantDeliveryViewStateEnum FAILED =
      _$principalGrantDeliveryViewStateEnum_FAILED;

  static Serializer<PrincipalGrantDeliveryViewStateEnum> get serializer =>
      _$principalGrantDeliveryViewStateEnumSerializer;

  const PrincipalGrantDeliveryViewStateEnum._(String name) : super(name);

  static BuiltSet<PrincipalGrantDeliveryViewStateEnum> get values =>
      _$principalGrantDeliveryViewStateEnumValues;
  static PrincipalGrantDeliveryViewStateEnum valueOf(String name) =>
      _$principalGrantDeliveryViewStateEnumValueOf(name);
}
