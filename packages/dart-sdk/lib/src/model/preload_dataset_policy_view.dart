//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'preload_dataset_policy_view.g.dart';

/// PreloadDatasetPolicyView
///
/// Properties:
/// * [datasetId]
/// * [schemaVersion]
/// * [maxAgeHours] - Owner-decided maximum age in hours; null while unset
/// * [status]
/// * [reasons]
@BuiltValue()
abstract class PreloadDatasetPolicyView
    implements
        Built<PreloadDatasetPolicyView, PreloadDatasetPolicyViewBuilder> {
  @BuiltValueField(wireName: r'dataset_id')
  String get datasetId;

  @BuiltValueField(wireName: r'schema_version')
  int get schemaVersion;

  /// Owner-decided maximum age in hours; null while unset
  @BuiltValueField(wireName: r'max_age_hours')
  int? get maxAgeHours;

  @BuiltValueField(wireName: r'status')
  PreloadDatasetPolicyViewStatusEnum get status;
  // enum statusEnum {  AVAILABLE,  UNAVAILABLE,  };

  @BuiltValueField(wireName: r'reasons')
  BuiltList<PreloadDatasetPolicyViewReasonsEnum> get reasons;
  // enum reasonsEnum {  NO_AUTHORIZED_SCOPE,  CAPACITY_CAP_REACHED,  EXPIRY_POLICY_UNSET,  PARTIAL_PAGE,  LEASE_UNAVAILABLE,  SCOPE_REVOKED,  SCOPE_NARROWED,  CURSOR_GAP,  LEASE_EXPIRED,  LEASE_REVOKED,  };

  PreloadDatasetPolicyView._();

  factory PreloadDatasetPolicyView([
    void updates(PreloadDatasetPolicyViewBuilder b),
  ]) = _$PreloadDatasetPolicyView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PreloadDatasetPolicyViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PreloadDatasetPolicyView> get serializer =>
      _$PreloadDatasetPolicyViewSerializer();
}

class _$PreloadDatasetPolicyViewSerializer
    implements PrimitiveSerializer<PreloadDatasetPolicyView> {
  @override
  final Iterable<Type> types = const [
    PreloadDatasetPolicyView,
    _$PreloadDatasetPolicyView,
  ];

  @override
  final String wireName = r'PreloadDatasetPolicyView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PreloadDatasetPolicyView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'dataset_id';
    yield serializers.serialize(
      object.datasetId,
      specifiedType: const FullType(String),
    );
    yield r'schema_version';
    yield serializers.serialize(
      object.schemaVersion,
      specifiedType: const FullType(int),
    );
    yield r'max_age_hours';
    yield object.maxAgeHours == null
        ? null
        : serializers.serialize(
            object.maxAgeHours,
            specifiedType: const FullType.nullable(int),
          );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(PreloadDatasetPolicyViewStatusEnum),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(BuiltList, [
        FullType(PreloadDatasetPolicyViewReasonsEnum),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PreloadDatasetPolicyView object, {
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
    required PreloadDatasetPolicyViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'dataset_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.datasetId = valueDes;
          break;
        case r'schema_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.schemaVersion = valueDes;
          break;
        case r'max_age_hours':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.maxAgeHours = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PreloadDatasetPolicyViewStatusEnum,
                    ),
                  )
                  as PreloadDatasetPolicyViewStatusEnum;
          result.status = valueDes;
          break;
        case r'reasons':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PreloadDatasetPolicyViewReasonsEnum),
                    ]),
                  )
                  as BuiltList<PreloadDatasetPolicyViewReasonsEnum>;
          result.reasons.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PreloadDatasetPolicyView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PreloadDatasetPolicyViewBuilder();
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

class PreloadDatasetPolicyViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'AVAILABLE')
  static const PreloadDatasetPolicyViewStatusEnum AVAILABLE =
      _$preloadDatasetPolicyViewStatusEnum_AVAILABLE;
  @BuiltValueEnumConst(wireName: r'UNAVAILABLE')
  static const PreloadDatasetPolicyViewStatusEnum UNAVAILABLE =
      _$preloadDatasetPolicyViewStatusEnum_UNAVAILABLE;

  static Serializer<PreloadDatasetPolicyViewStatusEnum> get serializer =>
      _$preloadDatasetPolicyViewStatusEnumSerializer;

  const PreloadDatasetPolicyViewStatusEnum._(String name) : super(name);

  static BuiltSet<PreloadDatasetPolicyViewStatusEnum> get values =>
      _$preloadDatasetPolicyViewStatusEnumValues;
  static PreloadDatasetPolicyViewStatusEnum valueOf(String name) =>
      _$preloadDatasetPolicyViewStatusEnumValueOf(name);
}

class PreloadDatasetPolicyViewReasonsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NO_AUTHORIZED_SCOPE')
  static const PreloadDatasetPolicyViewReasonsEnum NO_AUTHORIZED_SCOPE =
      _$preloadDatasetPolicyViewReasonsEnum_NO_AUTHORIZED_SCOPE;
  @BuiltValueEnumConst(wireName: r'CAPACITY_CAP_REACHED')
  static const PreloadDatasetPolicyViewReasonsEnum CAPACITY_CAP_REACHED =
      _$preloadDatasetPolicyViewReasonsEnum_CAPACITY_CAP_REACHED;
  @BuiltValueEnumConst(wireName: r'EXPIRY_POLICY_UNSET')
  static const PreloadDatasetPolicyViewReasonsEnum EXPIRY_POLICY_UNSET =
      _$preloadDatasetPolicyViewReasonsEnum_EXPIRY_POLICY_UNSET;
  @BuiltValueEnumConst(wireName: r'PARTIAL_PAGE')
  static const PreloadDatasetPolicyViewReasonsEnum PARTIAL_PAGE =
      _$preloadDatasetPolicyViewReasonsEnum_PARTIAL_PAGE;
  @BuiltValueEnumConst(wireName: r'LEASE_UNAVAILABLE')
  static const PreloadDatasetPolicyViewReasonsEnum LEASE_UNAVAILABLE =
      _$preloadDatasetPolicyViewReasonsEnum_LEASE_UNAVAILABLE;
  @BuiltValueEnumConst(wireName: r'SCOPE_REVOKED')
  static const PreloadDatasetPolicyViewReasonsEnum SCOPE_REVOKED =
      _$preloadDatasetPolicyViewReasonsEnum_SCOPE_REVOKED;
  @BuiltValueEnumConst(wireName: r'SCOPE_NARROWED')
  static const PreloadDatasetPolicyViewReasonsEnum SCOPE_NARROWED =
      _$preloadDatasetPolicyViewReasonsEnum_SCOPE_NARROWED;
  @BuiltValueEnumConst(wireName: r'CURSOR_GAP')
  static const PreloadDatasetPolicyViewReasonsEnum CURSOR_GAP =
      _$preloadDatasetPolicyViewReasonsEnum_CURSOR_GAP;
  @BuiltValueEnumConst(wireName: r'LEASE_EXPIRED')
  static const PreloadDatasetPolicyViewReasonsEnum LEASE_EXPIRED =
      _$preloadDatasetPolicyViewReasonsEnum_LEASE_EXPIRED;
  @BuiltValueEnumConst(wireName: r'LEASE_REVOKED')
  static const PreloadDatasetPolicyViewReasonsEnum LEASE_REVOKED =
      _$preloadDatasetPolicyViewReasonsEnum_LEASE_REVOKED;

  static Serializer<PreloadDatasetPolicyViewReasonsEnum> get serializer =>
      _$preloadDatasetPolicyViewReasonsEnumSerializer;

  const PreloadDatasetPolicyViewReasonsEnum._(String name) : super(name);

  static BuiltSet<PreloadDatasetPolicyViewReasonsEnum> get values =>
      _$preloadDatasetPolicyViewReasonsEnumValues;
  static PreloadDatasetPolicyViewReasonsEnum valueOf(String name) =>
      _$preloadDatasetPolicyViewReasonsEnumValueOf(name);
}
