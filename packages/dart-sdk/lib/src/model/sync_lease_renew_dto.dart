//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sync_lease_renew_dto.g.dart';

/// SyncLeaseRenewDto
///
/// Properties:
/// * [intentId] - Stable client intent identity
/// * [schoolId] - School leaf of the partition
@BuiltValue()
abstract class SyncLeaseRenewDto
    implements Built<SyncLeaseRenewDto, SyncLeaseRenewDtoBuilder> {
  /// Stable client intent identity
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// School leaf of the partition
  @BuiltValueField(wireName: r'school_id')
  String get schoolId;

  SyncLeaseRenewDto._();

  factory SyncLeaseRenewDto([void updates(SyncLeaseRenewDtoBuilder b)]) =
      _$SyncLeaseRenewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SyncLeaseRenewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SyncLeaseRenewDto> get serializer =>
      _$SyncLeaseRenewDtoSerializer();
}

class _$SyncLeaseRenewDtoSerializer
    implements PrimitiveSerializer<SyncLeaseRenewDto> {
  @override
  final Iterable<Type> types = const [SyncLeaseRenewDto, _$SyncLeaseRenewDto];

  @override
  final String wireName = r'SyncLeaseRenewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SyncLeaseRenewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'school_id';
    yield serializers.serialize(
      object.schoolId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SyncLeaseRenewDto object, {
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
    required SyncLeaseRenewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'school_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schoolId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SyncLeaseRenewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SyncLeaseRenewDtoBuilder();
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
