//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_nfc_signal_verdict_dto.g.dart';

/// TertiaryAttendanceNfcSignalVerdictDto
///
/// Properties:
/// * [sequence]
/// * [outcome]
/// * [reason]
/// * [commitsMark] - Always false: a card signal never commits a mark
/// * [evidenceRetained] - Attributable evidence is retained for every outcome
@BuiltValue()
abstract class TertiaryAttendanceNfcSignalVerdictDto
    implements
        Built<
          TertiaryAttendanceNfcSignalVerdictDto,
          TertiaryAttendanceNfcSignalVerdictDtoBuilder
        > {
  @BuiltValueField(wireName: r'sequence')
  num get sequence;

  @BuiltValueField(wireName: r'outcome')
  TertiaryAttendanceNfcSignalVerdictDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  review,  quarantined,  rejected,  };

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  /// Always false: a card signal never commits a mark
  @BuiltValueField(wireName: r'commits_mark')
  bool get commitsMark;

  /// Attributable evidence is retained for every outcome
  @BuiltValueField(wireName: r'evidence_retained')
  bool get evidenceRetained;

  TertiaryAttendanceNfcSignalVerdictDto._();

  factory TertiaryAttendanceNfcSignalVerdictDto([
    void updates(TertiaryAttendanceNfcSignalVerdictDtoBuilder b),
  ]) = _$TertiaryAttendanceNfcSignalVerdictDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceNfcSignalVerdictDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceNfcSignalVerdictDto> get serializer =>
      _$TertiaryAttendanceNfcSignalVerdictDtoSerializer();
}

class _$TertiaryAttendanceNfcSignalVerdictDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceNfcSignalVerdictDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceNfcSignalVerdictDto,
    _$TertiaryAttendanceNfcSignalVerdictDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceNfcSignalVerdictDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceNfcSignalVerdictDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'sequence';
    yield serializers.serialize(
      object.sequence,
      specifiedType: const FullType(num),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(
        TertiaryAttendanceNfcSignalVerdictDtoOutcomeEnum,
      ),
    );
    yield r'reason';
    yield object.reason == null
        ? null
        : serializers.serialize(
            object.reason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'commits_mark';
    yield serializers.serialize(
      object.commitsMark,
      specifiedType: const FullType(bool),
    );
    yield r'evidence_retained';
    yield serializers.serialize(
      object.evidenceRetained,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceNfcSignalVerdictDto object, {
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
    required TertiaryAttendanceNfcSignalVerdictDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'sequence':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.sequence = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryAttendanceNfcSignalVerdictDtoOutcomeEnum,
                    ),
                  )
                  as TertiaryAttendanceNfcSignalVerdictDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reason = valueDes;
          break;
        case r'commits_mark':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.commitsMark = valueDes;
          break;
        case r'evidence_retained':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.evidenceRetained = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAttendanceNfcSignalVerdictDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceNfcSignalVerdictDtoBuilder();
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

class TertiaryAttendanceNfcSignalVerdictDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'review')
  static const TertiaryAttendanceNfcSignalVerdictDtoOutcomeEnum review =
      _$tertiaryAttendanceNfcSignalVerdictDtoOutcomeEnum_review;
  @BuiltValueEnumConst(wireName: r'quarantined')
  static const TertiaryAttendanceNfcSignalVerdictDtoOutcomeEnum quarantined =
      _$tertiaryAttendanceNfcSignalVerdictDtoOutcomeEnum_quarantined;
  @BuiltValueEnumConst(wireName: r'rejected')
  static const TertiaryAttendanceNfcSignalVerdictDtoOutcomeEnum rejected =
      _$tertiaryAttendanceNfcSignalVerdictDtoOutcomeEnum_rejected;

  static Serializer<TertiaryAttendanceNfcSignalVerdictDtoOutcomeEnum>
  get serializer =>
      _$tertiaryAttendanceNfcSignalVerdictDtoOutcomeEnumSerializer;

  const TertiaryAttendanceNfcSignalVerdictDtoOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryAttendanceNfcSignalVerdictDtoOutcomeEnum>
  get values => _$tertiaryAttendanceNfcSignalVerdictDtoOutcomeEnumValues;
  static TertiaryAttendanceNfcSignalVerdictDtoOutcomeEnum valueOf(
    String name,
  ) => _$tertiaryAttendanceNfcSignalVerdictDtoOutcomeEnumValueOf(name);
}
