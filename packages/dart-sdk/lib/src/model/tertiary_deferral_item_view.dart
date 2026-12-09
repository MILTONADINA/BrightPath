//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_deferral_item_view.g.dart';

/// TertiaryDeferralItemView
///
/// Properties:
/// * [id]
/// * [learnerRef]
/// * [kind]
/// * [outcome]
/// * [state]
/// * [effectiveFrom] - School-local date
/// * [effectiveTo] - School-local date
/// * [versionNo]
/// * [supersedesId]
/// * [supersededById]
@BuiltValue()
abstract class TertiaryDeferralItemView
    implements
        Built<TertiaryDeferralItemView, TertiaryDeferralItemViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'learner_ref')
  String get learnerRef;

  @BuiltValueField(wireName: r'kind')
  TertiaryDeferralItemViewKindEnum get kind;
  // enum kindEnum {  DEFERRAL,  REINSTATEMENT,  };

  @BuiltValueField(wireName: r'outcome')
  TertiaryDeferralItemViewOutcomeEnum get outcome;
  // enum outcomeEnum {  APPROVED,  REFUSED,  };

  @BuiltValueField(wireName: r'state')
  TertiaryDeferralItemViewStateEnum get state;
  // enum stateEnum {  DEFERRED,  REINSTATED,  REFUSED,  REINSTATEMENT,  };

  /// School-local date
  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  /// School-local date
  @BuiltValueField(wireName: r'effective_to')
  String? get effectiveTo;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  @BuiltValueField(wireName: r'superseded_by_id')
  String? get supersededById;

  TertiaryDeferralItemView._();

  factory TertiaryDeferralItemView([
    void updates(TertiaryDeferralItemViewBuilder b),
  ]) = _$TertiaryDeferralItemView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryDeferralItemViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryDeferralItemView> get serializer =>
      _$TertiaryDeferralItemViewSerializer();
}

class _$TertiaryDeferralItemViewSerializer
    implements PrimitiveSerializer<TertiaryDeferralItemView> {
  @override
  final Iterable<Type> types = const [
    TertiaryDeferralItemView,
    _$TertiaryDeferralItemView,
  ];

  @override
  final String wireName = r'TertiaryDeferralItemView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryDeferralItemView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'learner_ref';
    yield serializers.serialize(
      object.learnerRef,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(TertiaryDeferralItemViewKindEnum),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(TertiaryDeferralItemViewOutcomeEnum),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(TertiaryDeferralItemViewStateEnum),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    yield r'effective_to';
    yield object.effectiveTo == null
        ? null
        : serializers.serialize(
            object.effectiveTo,
            specifiedType: const FullType.nullable(String),
          );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'supersedes_id';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'superseded_by_id';
    yield object.supersededById == null
        ? null
        : serializers.serialize(
            object.supersededById,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryDeferralItemView object, {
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
    required TertiaryDeferralItemViewBuilder result,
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
        case r'learner_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerRef = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryDeferralItemViewKindEnum,
                    ),
                  )
                  as TertiaryDeferralItemViewKindEnum;
          result.kind = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryDeferralItemViewOutcomeEnum,
                    ),
                  )
                  as TertiaryDeferralItemViewOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryDeferralItemViewStateEnum,
                    ),
                  )
                  as TertiaryDeferralItemViewStateEnum;
          result.state = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
          break;
        case r'superseded_by_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersededById = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryDeferralItemView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryDeferralItemViewBuilder();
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

class TertiaryDeferralItemViewKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DEFERRAL')
  static const TertiaryDeferralItemViewKindEnum DEFERRAL =
      _$tertiaryDeferralItemViewKindEnum_DEFERRAL;
  @BuiltValueEnumConst(wireName: r'REINSTATEMENT')
  static const TertiaryDeferralItemViewKindEnum REINSTATEMENT =
      _$tertiaryDeferralItemViewKindEnum_REINSTATEMENT;

  static Serializer<TertiaryDeferralItemViewKindEnum> get serializer =>
      _$tertiaryDeferralItemViewKindEnumSerializer;

  const TertiaryDeferralItemViewKindEnum._(String name) : super(name);

  static BuiltSet<TertiaryDeferralItemViewKindEnum> get values =>
      _$tertiaryDeferralItemViewKindEnumValues;
  static TertiaryDeferralItemViewKindEnum valueOf(String name) =>
      _$tertiaryDeferralItemViewKindEnumValueOf(name);
}

class TertiaryDeferralItemViewOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'APPROVED')
  static const TertiaryDeferralItemViewOutcomeEnum APPROVED =
      _$tertiaryDeferralItemViewOutcomeEnum_APPROVED;
  @BuiltValueEnumConst(wireName: r'REFUSED')
  static const TertiaryDeferralItemViewOutcomeEnum REFUSED =
      _$tertiaryDeferralItemViewOutcomeEnum_REFUSED;

  static Serializer<TertiaryDeferralItemViewOutcomeEnum> get serializer =>
      _$tertiaryDeferralItemViewOutcomeEnumSerializer;

  const TertiaryDeferralItemViewOutcomeEnum._(String name) : super(name);

  static BuiltSet<TertiaryDeferralItemViewOutcomeEnum> get values =>
      _$tertiaryDeferralItemViewOutcomeEnumValues;
  static TertiaryDeferralItemViewOutcomeEnum valueOf(String name) =>
      _$tertiaryDeferralItemViewOutcomeEnumValueOf(name);
}

class TertiaryDeferralItemViewStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DEFERRED')
  static const TertiaryDeferralItemViewStateEnum DEFERRED =
      _$tertiaryDeferralItemViewStateEnum_DEFERRED;
  @BuiltValueEnumConst(wireName: r'REINSTATED')
  static const TertiaryDeferralItemViewStateEnum REINSTATED =
      _$tertiaryDeferralItemViewStateEnum_REINSTATED;
  @BuiltValueEnumConst(wireName: r'REFUSED')
  static const TertiaryDeferralItemViewStateEnum REFUSED =
      _$tertiaryDeferralItemViewStateEnum_REFUSED;
  @BuiltValueEnumConst(wireName: r'REINSTATEMENT')
  static const TertiaryDeferralItemViewStateEnum REINSTATEMENT =
      _$tertiaryDeferralItemViewStateEnum_REINSTATEMENT;

  static Serializer<TertiaryDeferralItemViewStateEnum> get serializer =>
      _$tertiaryDeferralItemViewStateEnumSerializer;

  const TertiaryDeferralItemViewStateEnum._(String name) : super(name);

  static BuiltSet<TertiaryDeferralItemViewStateEnum> get values =>
      _$tertiaryDeferralItemViewStateEnumValues;
  static TertiaryDeferralItemViewStateEnum valueOf(String name) =>
      _$tertiaryDeferralItemViewStateEnumValueOf(name);
}
