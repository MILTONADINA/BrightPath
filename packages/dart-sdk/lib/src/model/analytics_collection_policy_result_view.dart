//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'analytics_collection_policy_result_view.g.dart';

/// AnalyticsCollectionPolicyResultView
///
/// Properties:
/// * [collectionCode]
/// * [versionNo]
/// * [state]
/// * [replayed]
/// * [purged] - Rows removed or reconciled per projection by this write; empty on a replay or a configure
@BuiltValue()
abstract class AnalyticsCollectionPolicyResultView
    implements
        Built<
          AnalyticsCollectionPolicyResultView,
          AnalyticsCollectionPolicyResultViewBuilder
        > {
  @BuiltValueField(wireName: r'collectionCode')
  String get collectionCode;

  @BuiltValueField(wireName: r'versionNo')
  int get versionNo;

  @BuiltValueField(wireName: r'state')
  AnalyticsCollectionPolicyResultViewStateEnum get state;
  // enum stateEnum {  ACTIVE,  WITHDRAWN,  };

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  /// Rows removed or reconciled per projection by this write; empty on a replay or a configure
  @BuiltValueField(wireName: r'purged')
  BuiltMap<String, int> get purged;

  AnalyticsCollectionPolicyResultView._();

  factory AnalyticsCollectionPolicyResultView([
    void updates(AnalyticsCollectionPolicyResultViewBuilder b),
  ]) = _$AnalyticsCollectionPolicyResultView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AnalyticsCollectionPolicyResultViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AnalyticsCollectionPolicyResultView> get serializer =>
      _$AnalyticsCollectionPolicyResultViewSerializer();
}

class _$AnalyticsCollectionPolicyResultViewSerializer
    implements PrimitiveSerializer<AnalyticsCollectionPolicyResultView> {
  @override
  final Iterable<Type> types = const [
    AnalyticsCollectionPolicyResultView,
    _$AnalyticsCollectionPolicyResultView,
  ];

  @override
  final String wireName = r'AnalyticsCollectionPolicyResultView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AnalyticsCollectionPolicyResultView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'collectionCode';
    yield serializers.serialize(
      object.collectionCode,
      specifiedType: const FullType(String),
    );
    yield r'versionNo';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(int),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        AnalyticsCollectionPolicyResultViewStateEnum,
      ),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
    yield r'purged';
    yield serializers.serialize(
      object.purged,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType(int),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AnalyticsCollectionPolicyResultView object, {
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
    required AnalyticsCollectionPolicyResultViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'collectionCode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.collectionCode = valueDes;
          break;
        case r'versionNo':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.versionNo = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AnalyticsCollectionPolicyResultViewStateEnum,
                    ),
                  )
                  as AnalyticsCollectionPolicyResultViewStateEnum;
          result.state = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        case r'purged':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType(int),
                    ]),
                  )
                  as BuiltMap<String, int>;
          result.purged.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AnalyticsCollectionPolicyResultView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AnalyticsCollectionPolicyResultViewBuilder();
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

class AnalyticsCollectionPolicyResultViewStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACTIVE')
  static const AnalyticsCollectionPolicyResultViewStateEnum ACTIVE =
      _$analyticsCollectionPolicyResultViewStateEnum_ACTIVE;
  @BuiltValueEnumConst(wireName: r'WITHDRAWN')
  static const AnalyticsCollectionPolicyResultViewStateEnum WITHDRAWN =
      _$analyticsCollectionPolicyResultViewStateEnum_WITHDRAWN;

  static Serializer<AnalyticsCollectionPolicyResultViewStateEnum>
  get serializer => _$analyticsCollectionPolicyResultViewStateEnumSerializer;

  const AnalyticsCollectionPolicyResultViewStateEnum._(String name)
    : super(name);

  static BuiltSet<AnalyticsCollectionPolicyResultViewStateEnum> get values =>
      _$analyticsCollectionPolicyResultViewStateEnumValues;
  static AnalyticsCollectionPolicyResultViewStateEnum valueOf(String name) =>
      _$analyticsCollectionPolicyResultViewStateEnumValueOf(name);
}
