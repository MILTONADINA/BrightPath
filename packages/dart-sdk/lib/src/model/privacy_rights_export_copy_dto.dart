//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_rights_export_copy_dto.g.dart';

/// PrivacyRightsExportCopyDto
///
/// Properties:
/// * [copy]
/// * [store]
/// * [state]
@BuiltValue()
abstract class PrivacyRightsExportCopyDto
    implements
        Built<PrivacyRightsExportCopyDto, PrivacyRightsExportCopyDtoBuilder> {
  @BuiltValueField(wireName: r'copy')
  String get copy;

  @BuiltValueField(wireName: r'store')
  PrivacyRightsExportCopyDtoStoreEnum get store;
  // enum storeEnum {  DATABASE,  AUTH,  STORAGE,  SEARCH,  CACHE,  DEVICE,  PROVIDER,  BACKUP,  TOMBSTONE,  };

  @BuiltValueField(wireName: r'state')
  PrivacyRightsExportCopyDtoStateEnum get state;
  // enum stateEnum {  COMPLETE,  PARTIAL,  UNAVAILABLE,  LEGAL_HOLD,  };

  PrivacyRightsExportCopyDto._();

  factory PrivacyRightsExportCopyDto([
    void updates(PrivacyRightsExportCopyDtoBuilder b),
  ]) = _$PrivacyRightsExportCopyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyRightsExportCopyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyRightsExportCopyDto> get serializer =>
      _$PrivacyRightsExportCopyDtoSerializer();
}

class _$PrivacyRightsExportCopyDtoSerializer
    implements PrimitiveSerializer<PrivacyRightsExportCopyDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyRightsExportCopyDto,
    _$PrivacyRightsExportCopyDto,
  ];

  @override
  final String wireName = r'PrivacyRightsExportCopyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyRightsExportCopyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'copy';
    yield serializers.serialize(
      object.copy,
      specifiedType: const FullType(String),
    );
    yield r'store';
    yield serializers.serialize(
      object.store,
      specifiedType: const FullType(PrivacyRightsExportCopyDtoStoreEnum),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(PrivacyRightsExportCopyDtoStateEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyRightsExportCopyDto object, {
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
    required PrivacyRightsExportCopyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'copy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.copy = valueDes;
          break;
        case r'store':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyRightsExportCopyDtoStoreEnum,
                    ),
                  )
                  as PrivacyRightsExportCopyDtoStoreEnum;
          result.store = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyRightsExportCopyDtoStateEnum,
                    ),
                  )
                  as PrivacyRightsExportCopyDtoStateEnum;
          result.state = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyRightsExportCopyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyRightsExportCopyDtoBuilder();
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

class PrivacyRightsExportCopyDtoStoreEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DATABASE')
  static const PrivacyRightsExportCopyDtoStoreEnum DATABASE =
      _$privacyRightsExportCopyDtoStoreEnum_DATABASE;
  @BuiltValueEnumConst(wireName: r'AUTH')
  static const PrivacyRightsExportCopyDtoStoreEnum AUTH =
      _$privacyRightsExportCopyDtoStoreEnum_AUTH;
  @BuiltValueEnumConst(wireName: r'STORAGE')
  static const PrivacyRightsExportCopyDtoStoreEnum STORAGE =
      _$privacyRightsExportCopyDtoStoreEnum_STORAGE;
  @BuiltValueEnumConst(wireName: r'SEARCH')
  static const PrivacyRightsExportCopyDtoStoreEnum SEARCH =
      _$privacyRightsExportCopyDtoStoreEnum_SEARCH;
  @BuiltValueEnumConst(wireName: r'CACHE')
  static const PrivacyRightsExportCopyDtoStoreEnum CACHE =
      _$privacyRightsExportCopyDtoStoreEnum_CACHE;
  @BuiltValueEnumConst(wireName: r'DEVICE')
  static const PrivacyRightsExportCopyDtoStoreEnum DEVICE =
      _$privacyRightsExportCopyDtoStoreEnum_DEVICE;
  @BuiltValueEnumConst(wireName: r'PROVIDER')
  static const PrivacyRightsExportCopyDtoStoreEnum PROVIDER =
      _$privacyRightsExportCopyDtoStoreEnum_PROVIDER;
  @BuiltValueEnumConst(wireName: r'BACKUP')
  static const PrivacyRightsExportCopyDtoStoreEnum BACKUP =
      _$privacyRightsExportCopyDtoStoreEnum_BACKUP;
  @BuiltValueEnumConst(wireName: r'TOMBSTONE')
  static const PrivacyRightsExportCopyDtoStoreEnum TOMBSTONE =
      _$privacyRightsExportCopyDtoStoreEnum_TOMBSTONE;

  static Serializer<PrivacyRightsExportCopyDtoStoreEnum> get serializer =>
      _$privacyRightsExportCopyDtoStoreEnumSerializer;

  const PrivacyRightsExportCopyDtoStoreEnum._(String name) : super(name);

  static BuiltSet<PrivacyRightsExportCopyDtoStoreEnum> get values =>
      _$privacyRightsExportCopyDtoStoreEnumValues;
  static PrivacyRightsExportCopyDtoStoreEnum valueOf(String name) =>
      _$privacyRightsExportCopyDtoStoreEnumValueOf(name);
}

class PrivacyRightsExportCopyDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'COMPLETE')
  static const PrivacyRightsExportCopyDtoStateEnum COMPLETE =
      _$privacyRightsExportCopyDtoStateEnum_COMPLETE;
  @BuiltValueEnumConst(wireName: r'PARTIAL')
  static const PrivacyRightsExportCopyDtoStateEnum PARTIAL =
      _$privacyRightsExportCopyDtoStateEnum_PARTIAL;
  @BuiltValueEnumConst(wireName: r'UNAVAILABLE')
  static const PrivacyRightsExportCopyDtoStateEnum UNAVAILABLE =
      _$privacyRightsExportCopyDtoStateEnum_UNAVAILABLE;
  @BuiltValueEnumConst(wireName: r'LEGAL_HOLD')
  static const PrivacyRightsExportCopyDtoStateEnum LEGAL_HOLD =
      _$privacyRightsExportCopyDtoStateEnum_LEGAL_HOLD;

  static Serializer<PrivacyRightsExportCopyDtoStateEnum> get serializer =>
      _$privacyRightsExportCopyDtoStateEnumSerializer;

  const PrivacyRightsExportCopyDtoStateEnum._(String name) : super(name);

  static BuiltSet<PrivacyRightsExportCopyDtoStateEnum> get values =>
      _$privacyRightsExportCopyDtoStateEnumValues;
  static PrivacyRightsExportCopyDtoStateEnum valueOf(String name) =>
      _$privacyRightsExportCopyDtoStateEnumValueOf(name);
}
