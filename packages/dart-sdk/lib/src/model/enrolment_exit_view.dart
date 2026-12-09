//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/enrolment_exit_closed_membership_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enrolment_exit_view.g.dart';

/// EnrolmentExitView
///
/// Properties:
/// * [exitId]
/// * [enrolmentId]
/// * [effectiveAt]
/// * [reasonCode]
/// * [reasonText]
/// * [exitKind] - Kind of exit; a voluntary withdrawal never becomes an involuntary exclusion
/// * [impliedDecisions] - Progression decisions this withdrawal implies; always empty (no probation, standing or deferral is created)
/// * [closedMemberships]
/// * [retainedHistory] - History classes the withdrawal left untouched: invoices, payments and settlements (financial), published grades (academic), audit facts and open obligations such as library loans; no transcript is issued
/// * [recordedAt]
@BuiltValue()
abstract class EnrolmentExitView
    implements Built<EnrolmentExitView, EnrolmentExitViewBuilder> {
  @BuiltValueField(wireName: r'exit_id')
  String get exitId;

  @BuiltValueField(wireName: r'enrolment_id')
  String get enrolmentId;

  @BuiltValueField(wireName: r'effective_at')
  DateTime get effectiveAt;

  @BuiltValueField(wireName: r'reason_code')
  EnrolmentExitViewReasonCodeEnum get reasonCode;
  // enum reasonCodeEnum {  VOLUNTARY,  };

  @BuiltValueField(wireName: r'reason_text')
  String? get reasonText;

  /// Kind of exit; a voluntary withdrawal never becomes an involuntary exclusion
  @BuiltValueField(wireName: r'exit_kind')
  EnrolmentExitViewExitKindEnum get exitKind;
  // enum exitKindEnum {  VOLUNTARY_WITHDRAWAL,  };

  /// Progression decisions this withdrawal implies; always empty (no probation, standing or deferral is created)
  @BuiltValueField(wireName: r'implied_decisions')
  BuiltList<String> get impliedDecisions;

  @BuiltValueField(wireName: r'closed_memberships')
  BuiltList<EnrolmentExitClosedMembershipView> get closedMemberships;

  /// History classes the withdrawal left untouched: invoices, payments and settlements (financial), published grades (academic), audit facts and open obligations such as library loans; no transcript is issued
  @BuiltValueField(wireName: r'retained_history')
  BuiltList<EnrolmentExitViewRetainedHistoryEnum> get retainedHistory;
  // enum retainedHistoryEnum {  financial,  academic,  audit,  obligations,  };

  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  EnrolmentExitView._();

  factory EnrolmentExitView([void updates(EnrolmentExitViewBuilder b)]) =
      _$EnrolmentExitView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EnrolmentExitViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EnrolmentExitView> get serializer =>
      _$EnrolmentExitViewSerializer();
}

class _$EnrolmentExitViewSerializer
    implements PrimitiveSerializer<EnrolmentExitView> {
  @override
  final Iterable<Type> types = const [EnrolmentExitView, _$EnrolmentExitView];

  @override
  final String wireName = r'EnrolmentExitView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnrolmentExitView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'exit_id';
    yield serializers.serialize(
      object.exitId,
      specifiedType: const FullType(String),
    );
    yield r'enrolment_id';
    yield serializers.serialize(
      object.enrolmentId,
      specifiedType: const FullType(String),
    );
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'reason_code';
    yield serializers.serialize(
      object.reasonCode,
      specifiedType: const FullType(EnrolmentExitViewReasonCodeEnum),
    );
    if (object.reasonText != null) {
      yield r'reason_text';
      yield serializers.serialize(
        object.reasonText,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'exit_kind';
    yield serializers.serialize(
      object.exitKind,
      specifiedType: const FullType(EnrolmentExitViewExitKindEnum),
    );
    yield r'implied_decisions';
    yield serializers.serialize(
      object.impliedDecisions,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'closed_memberships';
    yield serializers.serialize(
      object.closedMemberships,
      specifiedType: const FullType(BuiltList, [
        FullType(EnrolmentExitClosedMembershipView),
      ]),
    );
    yield r'retained_history';
    yield serializers.serialize(
      object.retainedHistory,
      specifiedType: const FullType(BuiltList, [
        FullType(EnrolmentExitViewRetainedHistoryEnum),
      ]),
    );
    yield r'recorded_at';
    yield serializers.serialize(
      object.recordedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EnrolmentExitView object, {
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
    required EnrolmentExitViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'exit_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.exitId = valueDes;
          break;
        case r'enrolment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.enrolmentId = valueDes;
          break;
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveAt = valueDes;
          break;
        case r'reason_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EnrolmentExitViewReasonCodeEnum,
                    ),
                  )
                  as EnrolmentExitViewReasonCodeEnum;
          result.reasonCode = valueDes;
          break;
        case r'reason_text':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reasonText = valueDes;
          break;
        case r'exit_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EnrolmentExitViewExitKindEnum,
                    ),
                  )
                  as EnrolmentExitViewExitKindEnum;
          result.exitKind = valueDes;
          break;
        case r'implied_decisions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.impliedDecisions.replace(valueDes);
          break;
        case r'closed_memberships':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(EnrolmentExitClosedMembershipView),
                    ]),
                  )
                  as BuiltList<EnrolmentExitClosedMembershipView>;
          result.closedMemberships.replace(valueDes);
          break;
        case r'retained_history':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(EnrolmentExitViewRetainedHistoryEnum),
                    ]),
                  )
                  as BuiltList<EnrolmentExitViewRetainedHistoryEnum>;
          result.retainedHistory.replace(valueDes);
          break;
        case r'recorded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.recordedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EnrolmentExitView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EnrolmentExitViewBuilder();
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

class EnrolmentExitViewReasonCodeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'VOLUNTARY')
  static const EnrolmentExitViewReasonCodeEnum VOLUNTARY =
      _$enrolmentExitViewReasonCodeEnum_VOLUNTARY;

  static Serializer<EnrolmentExitViewReasonCodeEnum> get serializer =>
      _$enrolmentExitViewReasonCodeEnumSerializer;

  const EnrolmentExitViewReasonCodeEnum._(String name) : super(name);

  static BuiltSet<EnrolmentExitViewReasonCodeEnum> get values =>
      _$enrolmentExitViewReasonCodeEnumValues;
  static EnrolmentExitViewReasonCodeEnum valueOf(String name) =>
      _$enrolmentExitViewReasonCodeEnumValueOf(name);
}

class EnrolmentExitViewExitKindEnum extends EnumClass {
  /// Kind of exit; a voluntary withdrawal never becomes an involuntary exclusion
  @BuiltValueEnumConst(wireName: r'VOLUNTARY_WITHDRAWAL')
  static const EnrolmentExitViewExitKindEnum VOLUNTARY_WITHDRAWAL =
      _$enrolmentExitViewExitKindEnum_VOLUNTARY_WITHDRAWAL;

  static Serializer<EnrolmentExitViewExitKindEnum> get serializer =>
      _$enrolmentExitViewExitKindEnumSerializer;

  const EnrolmentExitViewExitKindEnum._(String name) : super(name);

  static BuiltSet<EnrolmentExitViewExitKindEnum> get values =>
      _$enrolmentExitViewExitKindEnumValues;
  static EnrolmentExitViewExitKindEnum valueOf(String name) =>
      _$enrolmentExitViewExitKindEnumValueOf(name);
}

class EnrolmentExitViewRetainedHistoryEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'financial')
  static const EnrolmentExitViewRetainedHistoryEnum financial =
      _$enrolmentExitViewRetainedHistoryEnum_financial;
  @BuiltValueEnumConst(wireName: r'academic')
  static const EnrolmentExitViewRetainedHistoryEnum academic =
      _$enrolmentExitViewRetainedHistoryEnum_academic;
  @BuiltValueEnumConst(wireName: r'audit')
  static const EnrolmentExitViewRetainedHistoryEnum audit =
      _$enrolmentExitViewRetainedHistoryEnum_audit;
  @BuiltValueEnumConst(wireName: r'obligations')
  static const EnrolmentExitViewRetainedHistoryEnum obligations =
      _$enrolmentExitViewRetainedHistoryEnum_obligations;

  static Serializer<EnrolmentExitViewRetainedHistoryEnum> get serializer =>
      _$enrolmentExitViewRetainedHistoryEnumSerializer;

  const EnrolmentExitViewRetainedHistoryEnum._(String name) : super(name);

  static BuiltSet<EnrolmentExitViewRetainedHistoryEnum> get values =>
      _$enrolmentExitViewRetainedHistoryEnumValues;
  static EnrolmentExitViewRetainedHistoryEnum valueOf(String name) =>
      _$enrolmentExitViewRetainedHistoryEnumValueOf(name);
}
