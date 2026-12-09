//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_appeal_projection_view.g.dart';

/// ConductAppealProjectionView
///
/// Properties:
/// * [appealId]
/// * [decided]
/// * [findingStatus]
/// * [correctedByAppealId]
/// * [historyDecisionIds] - Earlier decisions stay in the lawful history
@BuiltValue()
abstract class ConductAppealProjectionView
    implements
        Built<ConductAppealProjectionView, ConductAppealProjectionViewBuilder> {
  @BuiltValueField(wireName: r'appeal_id')
  String get appealId;

  @BuiltValueField(wireName: r'decided')
  bool get decided;

  @BuiltValueField(wireName: r'findingStatus')
  ConductAppealProjectionViewFindingStatusEnum get findingStatus;
  // enum findingStatusEnum {  substantiated,  overturned,  };

  @BuiltValueField(wireName: r'correctedByAppealId')
  String? get correctedByAppealId;

  /// Earlier decisions stay in the lawful history
  @BuiltValueField(wireName: r'historyDecisionIds')
  BuiltList<String> get historyDecisionIds;

  ConductAppealProjectionView._();

  factory ConductAppealProjectionView([
    void updates(ConductAppealProjectionViewBuilder b),
  ]) = _$ConductAppealProjectionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductAppealProjectionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductAppealProjectionView> get serializer =>
      _$ConductAppealProjectionViewSerializer();
}

class _$ConductAppealProjectionViewSerializer
    implements PrimitiveSerializer<ConductAppealProjectionView> {
  @override
  final Iterable<Type> types = const [
    ConductAppealProjectionView,
    _$ConductAppealProjectionView,
  ];

  @override
  final String wireName = r'ConductAppealProjectionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductAppealProjectionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'appeal_id';
    yield serializers.serialize(
      object.appealId,
      specifiedType: const FullType(String),
    );
    yield r'decided';
    yield serializers.serialize(
      object.decided,
      specifiedType: const FullType(bool),
    );
    yield r'findingStatus';
    yield serializers.serialize(
      object.findingStatus,
      specifiedType: const FullType(
        ConductAppealProjectionViewFindingStatusEnum,
      ),
    );
    yield r'correctedByAppealId';
    yield object.correctedByAppealId == null
        ? null
        : serializers.serialize(
            object.correctedByAppealId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'historyDecisionIds';
    yield serializers.serialize(
      object.historyDecisionIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductAppealProjectionView object, {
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
    required ConductAppealProjectionViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'appeal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.appealId = valueDes;
          break;
        case r'decided':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.decided = valueDes;
          break;
        case r'findingStatus':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ConductAppealProjectionViewFindingStatusEnum,
                    ),
                  )
                  as ConductAppealProjectionViewFindingStatusEnum;
          result.findingStatus = valueDes;
          break;
        case r'correctedByAppealId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.correctedByAppealId = valueDes;
          break;
        case r'historyDecisionIds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.historyDecisionIds.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductAppealProjectionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductAppealProjectionViewBuilder();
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

class ConductAppealProjectionViewFindingStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'substantiated')
  static const ConductAppealProjectionViewFindingStatusEnum substantiated =
      _$conductAppealProjectionViewFindingStatusEnum_substantiated;
  @BuiltValueEnumConst(wireName: r'overturned')
  static const ConductAppealProjectionViewFindingStatusEnum overturned =
      _$conductAppealProjectionViewFindingStatusEnum_overturned;

  static Serializer<ConductAppealProjectionViewFindingStatusEnum>
  get serializer => _$conductAppealProjectionViewFindingStatusEnumSerializer;

  const ConductAppealProjectionViewFindingStatusEnum._(String name)
    : super(name);

  static BuiltSet<ConductAppealProjectionViewFindingStatusEnum> get values =>
      _$conductAppealProjectionViewFindingStatusEnumValues;
  static ConductAppealProjectionViewFindingStatusEnum valueOf(String name) =>
      _$conductAppealProjectionViewFindingStatusEnumValueOf(name);
}
