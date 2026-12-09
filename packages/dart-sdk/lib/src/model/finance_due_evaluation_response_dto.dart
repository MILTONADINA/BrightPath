//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_due_evaluation_response_dto.g.dart';

/// FinanceDueEvaluationResponseDto
///
/// Properties:
/// * [invoiceId]
/// * [overdueLabel]
/// * [reminder]
/// * [penalty] - Always false
/// * [restrictions] - Always empty
/// * [schoolLocalDate]
/// * [reason]
/// * [needsReview]
@BuiltValue()
abstract class FinanceDueEvaluationResponseDto
    implements
        Built<
          FinanceDueEvaluationResponseDto,
          FinanceDueEvaluationResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'invoice_id')
  String get invoiceId;

  @BuiltValueField(wireName: r'overdue_label')
  bool get overdueLabel;

  @BuiltValueField(wireName: r'reminder')
  bool get reminder;

  /// Always false
  @BuiltValueField(wireName: r'penalty')
  bool get penalty;

  /// Always empty
  @BuiltValueField(wireName: r'restrictions')
  BuiltList<String> get restrictions;

  @BuiltValueField(wireName: r'school_local_date')
  Date? get schoolLocalDate;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'needs_review')
  bool get needsReview;

  FinanceDueEvaluationResponseDto._();

  factory FinanceDueEvaluationResponseDto([
    void updates(FinanceDueEvaluationResponseDtoBuilder b),
  ]) = _$FinanceDueEvaluationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceDueEvaluationResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceDueEvaluationResponseDto> get serializer =>
      _$FinanceDueEvaluationResponseDtoSerializer();
}

class _$FinanceDueEvaluationResponseDtoSerializer
    implements PrimitiveSerializer<FinanceDueEvaluationResponseDto> {
  @override
  final Iterable<Type> types = const [
    FinanceDueEvaluationResponseDto,
    _$FinanceDueEvaluationResponseDto,
  ];

  @override
  final String wireName = r'FinanceDueEvaluationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceDueEvaluationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'invoice_id';
    yield serializers.serialize(
      object.invoiceId,
      specifiedType: const FullType(String),
    );
    yield r'overdue_label';
    yield serializers.serialize(
      object.overdueLabel,
      specifiedType: const FullType(bool),
    );
    yield r'reminder';
    yield serializers.serialize(
      object.reminder,
      specifiedType: const FullType(bool),
    );
    yield r'penalty';
    yield serializers.serialize(
      object.penalty,
      specifiedType: const FullType(bool),
    );
    yield r'restrictions';
    yield serializers.serialize(
      object.restrictions,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'school_local_date';
    yield object.schoolLocalDate == null
        ? null
        : serializers.serialize(
            object.schoolLocalDate,
            specifiedType: const FullType.nullable(Date),
          );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'needs_review';
    yield serializers.serialize(
      object.needsReview,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceDueEvaluationResponseDto object, {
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
    required FinanceDueEvaluationResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'invoice_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.invoiceId = valueDes;
          break;
        case r'overdue_label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.overdueLabel = valueDes;
          break;
        case r'reminder':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.reminder = valueDes;
          break;
        case r'penalty':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.penalty = valueDes;
          break;
        case r'restrictions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.restrictions.replace(valueDes);
          break;
        case r'school_local_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(Date),
                  )
                  as Date?;
          if (valueDes == null) continue;
          result.schoolLocalDate = valueDes;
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
        case r'needs_review':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.needsReview = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceDueEvaluationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceDueEvaluationResponseDtoBuilder();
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
