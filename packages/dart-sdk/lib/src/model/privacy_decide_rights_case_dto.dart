//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/privacy_erasure_hold_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_decide_rights_case_dto.g.dart';

/// PrivacyDecideRightsCaseDto
///
/// Properties:
/// * [expectedVersion] - Case version read by the handler (compare-and-set)
/// * [decision]
/// * [reason]
/// * [stores] - Stores to fulfil for non-erasure cases (erasure always plans every store)
/// * [holds] - Erasure: stores excepted with their basis
@BuiltValue()
abstract class PrivacyDecideRightsCaseDto
    implements
        Built<PrivacyDecideRightsCaseDto, PrivacyDecideRightsCaseDtoBuilder> {
  /// Case version read by the handler (compare-and-set)
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  @BuiltValueField(wireName: r'decision')
  PrivacyDecideRightsCaseDtoDecisionEnum get decision;
  // enum decisionEnum {  GRANTED,  PARTIAL,  DENIED,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Stores to fulfil for non-erasure cases (erasure always plans every store)
  @BuiltValueField(wireName: r'stores')
  BuiltList<PrivacyDecideRightsCaseDtoStoresEnum>? get stores;
  // enum storesEnum {  DATABASE,  AUTH,  STORAGE,  SEARCH,  CACHE,  DEVICE,  PROVIDER,  BACKUP,  TOMBSTONE,  };

  /// Erasure: stores excepted with their basis
  @BuiltValueField(wireName: r'holds')
  BuiltList<PrivacyErasureHoldDto>? get holds;

  PrivacyDecideRightsCaseDto._();

  factory PrivacyDecideRightsCaseDto([
    void updates(PrivacyDecideRightsCaseDtoBuilder b),
  ]) = _$PrivacyDecideRightsCaseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyDecideRightsCaseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyDecideRightsCaseDto> get serializer =>
      _$PrivacyDecideRightsCaseDtoSerializer();
}

class _$PrivacyDecideRightsCaseDtoSerializer
    implements PrimitiveSerializer<PrivacyDecideRightsCaseDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyDecideRightsCaseDto,
    _$PrivacyDecideRightsCaseDto,
  ];

  @override
  final String wireName = r'PrivacyDecideRightsCaseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyDecideRightsCaseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(PrivacyDecideRightsCaseDtoDecisionEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.stores != null) {
      yield r'stores';
      yield serializers.serialize(
        object.stores,
        specifiedType: const FullType(BuiltList, [
          FullType(PrivacyDecideRightsCaseDtoStoresEnum),
        ]),
      );
    }
    if (object.holds != null) {
      yield r'holds';
      yield serializers.serialize(
        object.holds,
        specifiedType: const FullType(BuiltList, [
          FullType(PrivacyErasureHoldDto),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyDecideRightsCaseDto object, {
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
    required PrivacyDecideRightsCaseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyDecideRightsCaseDtoDecisionEnum,
                    ),
                  )
                  as PrivacyDecideRightsCaseDtoDecisionEnum;
          result.decision = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'stores':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PrivacyDecideRightsCaseDtoStoresEnum),
                    ]),
                  )
                  as BuiltList<PrivacyDecideRightsCaseDtoStoresEnum>;
          result.stores.replace(valueDes);
          break;
        case r'holds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PrivacyErasureHoldDto),
                    ]),
                  )
                  as BuiltList<PrivacyErasureHoldDto>;
          result.holds.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyDecideRightsCaseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyDecideRightsCaseDtoBuilder();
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

class PrivacyDecideRightsCaseDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'GRANTED')
  static const PrivacyDecideRightsCaseDtoDecisionEnum GRANTED =
      _$privacyDecideRightsCaseDtoDecisionEnum_GRANTED;
  @BuiltValueEnumConst(wireName: r'PARTIAL')
  static const PrivacyDecideRightsCaseDtoDecisionEnum PARTIAL =
      _$privacyDecideRightsCaseDtoDecisionEnum_PARTIAL;
  @BuiltValueEnumConst(wireName: r'DENIED')
  static const PrivacyDecideRightsCaseDtoDecisionEnum DENIED =
      _$privacyDecideRightsCaseDtoDecisionEnum_DENIED;

  static Serializer<PrivacyDecideRightsCaseDtoDecisionEnum> get serializer =>
      _$privacyDecideRightsCaseDtoDecisionEnumSerializer;

  const PrivacyDecideRightsCaseDtoDecisionEnum._(String name) : super(name);

  static BuiltSet<PrivacyDecideRightsCaseDtoDecisionEnum> get values =>
      _$privacyDecideRightsCaseDtoDecisionEnumValues;
  static PrivacyDecideRightsCaseDtoDecisionEnum valueOf(String name) =>
      _$privacyDecideRightsCaseDtoDecisionEnumValueOf(name);
}

class PrivacyDecideRightsCaseDtoStoresEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DATABASE')
  static const PrivacyDecideRightsCaseDtoStoresEnum DATABASE =
      _$privacyDecideRightsCaseDtoStoresEnum_DATABASE;
  @BuiltValueEnumConst(wireName: r'AUTH')
  static const PrivacyDecideRightsCaseDtoStoresEnum AUTH =
      _$privacyDecideRightsCaseDtoStoresEnum_AUTH;
  @BuiltValueEnumConst(wireName: r'STORAGE')
  static const PrivacyDecideRightsCaseDtoStoresEnum STORAGE =
      _$privacyDecideRightsCaseDtoStoresEnum_STORAGE;
  @BuiltValueEnumConst(wireName: r'SEARCH')
  static const PrivacyDecideRightsCaseDtoStoresEnum SEARCH =
      _$privacyDecideRightsCaseDtoStoresEnum_SEARCH;
  @BuiltValueEnumConst(wireName: r'CACHE')
  static const PrivacyDecideRightsCaseDtoStoresEnum CACHE =
      _$privacyDecideRightsCaseDtoStoresEnum_CACHE;
  @BuiltValueEnumConst(wireName: r'DEVICE')
  static const PrivacyDecideRightsCaseDtoStoresEnum DEVICE =
      _$privacyDecideRightsCaseDtoStoresEnum_DEVICE;
  @BuiltValueEnumConst(wireName: r'PROVIDER')
  static const PrivacyDecideRightsCaseDtoStoresEnum PROVIDER =
      _$privacyDecideRightsCaseDtoStoresEnum_PROVIDER;
  @BuiltValueEnumConst(wireName: r'BACKUP')
  static const PrivacyDecideRightsCaseDtoStoresEnum BACKUP =
      _$privacyDecideRightsCaseDtoStoresEnum_BACKUP;
  @BuiltValueEnumConst(wireName: r'TOMBSTONE')
  static const PrivacyDecideRightsCaseDtoStoresEnum TOMBSTONE =
      _$privacyDecideRightsCaseDtoStoresEnum_TOMBSTONE;

  static Serializer<PrivacyDecideRightsCaseDtoStoresEnum> get serializer =>
      _$privacyDecideRightsCaseDtoStoresEnumSerializer;

  const PrivacyDecideRightsCaseDtoStoresEnum._(String name) : super(name);

  static BuiltSet<PrivacyDecideRightsCaseDtoStoresEnum> get values =>
      _$privacyDecideRightsCaseDtoStoresEnumValues;
  static PrivacyDecideRightsCaseDtoStoresEnum valueOf(String name) =>
      _$privacyDecideRightsCaseDtoStoresEnumValueOf(name);
}
