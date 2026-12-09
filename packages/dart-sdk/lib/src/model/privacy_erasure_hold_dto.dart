//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_erasure_hold_dto.g.dart';

/// PrivacyErasureHoldDto
///
/// Properties:
/// * [store]
/// * [basisRef] - Retention authority or legal-hold basis reference
@BuiltValue()
abstract class PrivacyErasureHoldDto
    implements Built<PrivacyErasureHoldDto, PrivacyErasureHoldDtoBuilder> {
  @BuiltValueField(wireName: r'store')
  PrivacyErasureHoldDtoStoreEnum get store;
  // enum storeEnum {  DATABASE,  AUTH,  STORAGE,  SEARCH,  CACHE,  DEVICE,  PROVIDER,  BACKUP,  TOMBSTONE,  };

  /// Retention authority or legal-hold basis reference
  @BuiltValueField(wireName: r'basis_ref')
  String get basisRef;

  PrivacyErasureHoldDto._();

  factory PrivacyErasureHoldDto([
    void updates(PrivacyErasureHoldDtoBuilder b),
  ]) = _$PrivacyErasureHoldDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyErasureHoldDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyErasureHoldDto> get serializer =>
      _$PrivacyErasureHoldDtoSerializer();
}

class _$PrivacyErasureHoldDtoSerializer
    implements PrimitiveSerializer<PrivacyErasureHoldDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyErasureHoldDto,
    _$PrivacyErasureHoldDto,
  ];

  @override
  final String wireName = r'PrivacyErasureHoldDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyErasureHoldDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'store';
    yield serializers.serialize(
      object.store,
      specifiedType: const FullType(PrivacyErasureHoldDtoStoreEnum),
    );
    yield r'basis_ref';
    yield serializers.serialize(
      object.basisRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyErasureHoldDto object, {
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
    required PrivacyErasureHoldDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'store':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyErasureHoldDtoStoreEnum,
                    ),
                  )
                  as PrivacyErasureHoldDtoStoreEnum;
          result.store = valueDes;
          break;
        case r'basis_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.basisRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyErasureHoldDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyErasureHoldDtoBuilder();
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

class PrivacyErasureHoldDtoStoreEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DATABASE')
  static const PrivacyErasureHoldDtoStoreEnum DATABASE =
      _$privacyErasureHoldDtoStoreEnum_DATABASE;
  @BuiltValueEnumConst(wireName: r'AUTH')
  static const PrivacyErasureHoldDtoStoreEnum AUTH =
      _$privacyErasureHoldDtoStoreEnum_AUTH;
  @BuiltValueEnumConst(wireName: r'STORAGE')
  static const PrivacyErasureHoldDtoStoreEnum STORAGE =
      _$privacyErasureHoldDtoStoreEnum_STORAGE;
  @BuiltValueEnumConst(wireName: r'SEARCH')
  static const PrivacyErasureHoldDtoStoreEnum SEARCH =
      _$privacyErasureHoldDtoStoreEnum_SEARCH;
  @BuiltValueEnumConst(wireName: r'CACHE')
  static const PrivacyErasureHoldDtoStoreEnum CACHE =
      _$privacyErasureHoldDtoStoreEnum_CACHE;
  @BuiltValueEnumConst(wireName: r'DEVICE')
  static const PrivacyErasureHoldDtoStoreEnum DEVICE =
      _$privacyErasureHoldDtoStoreEnum_DEVICE;
  @BuiltValueEnumConst(wireName: r'PROVIDER')
  static const PrivacyErasureHoldDtoStoreEnum PROVIDER =
      _$privacyErasureHoldDtoStoreEnum_PROVIDER;
  @BuiltValueEnumConst(wireName: r'BACKUP')
  static const PrivacyErasureHoldDtoStoreEnum BACKUP =
      _$privacyErasureHoldDtoStoreEnum_BACKUP;
  @BuiltValueEnumConst(wireName: r'TOMBSTONE')
  static const PrivacyErasureHoldDtoStoreEnum TOMBSTONE =
      _$privacyErasureHoldDtoStoreEnum_TOMBSTONE;

  static Serializer<PrivacyErasureHoldDtoStoreEnum> get serializer =>
      _$privacyErasureHoldDtoStoreEnumSerializer;

  const PrivacyErasureHoldDtoStoreEnum._(String name) : super(name);

  static BuiltSet<PrivacyErasureHoldDtoStoreEnum> get values =>
      _$privacyErasureHoldDtoStoreEnumValues;
  static PrivacyErasureHoldDtoStoreEnum valueOf(String name) =>
      _$privacyErasureHoldDtoStoreEnumValueOf(name);
}
