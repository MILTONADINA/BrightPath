//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enrolment_exit_correction_view.g.dart';

/// EnrolmentExitCorrectionView
///
/// Properties:
/// * [correctionId]
/// * [correctsExitId] - The exit this correction links to
/// * [enrolmentId]
/// * [effectiveAt]
/// * [reasonCode]
/// * [reasonText]
/// * [recordedAt]
@BuiltValue()
abstract class EnrolmentExitCorrectionView
    implements
        Built<EnrolmentExitCorrectionView, EnrolmentExitCorrectionViewBuilder> {
  @BuiltValueField(wireName: r'correction_id')
  String get correctionId;

  /// The exit this correction links to
  @BuiltValueField(wireName: r'corrects_exit_id')
  String get correctsExitId;

  @BuiltValueField(wireName: r'enrolment_id')
  String get enrolmentId;

  @BuiltValueField(wireName: r'effective_at')
  DateTime? get effectiveAt;

  @BuiltValueField(wireName: r'reason_code')
  EnrolmentExitCorrectionViewReasonCodeEnum? get reasonCode;
  // enum reasonCodeEnum {  VOLUNTARY,  };

  @BuiltValueField(wireName: r'reason_text')
  String? get reasonText;

  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  EnrolmentExitCorrectionView._();

  factory EnrolmentExitCorrectionView([
    void updates(EnrolmentExitCorrectionViewBuilder b),
  ]) = _$EnrolmentExitCorrectionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EnrolmentExitCorrectionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EnrolmentExitCorrectionView> get serializer =>
      _$EnrolmentExitCorrectionViewSerializer();
}

class _$EnrolmentExitCorrectionViewSerializer
    implements PrimitiveSerializer<EnrolmentExitCorrectionView> {
  @override
  final Iterable<Type> types = const [
    EnrolmentExitCorrectionView,
    _$EnrolmentExitCorrectionView,
  ];

  @override
  final String wireName = r'EnrolmentExitCorrectionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnrolmentExitCorrectionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'correction_id';
    yield serializers.serialize(
      object.correctionId,
      specifiedType: const FullType(String),
    );
    yield r'corrects_exit_id';
    yield serializers.serialize(
      object.correctsExitId,
      specifiedType: const FullType(String),
    );
    yield r'enrolment_id';
    yield serializers.serialize(
      object.enrolmentId,
      specifiedType: const FullType(String),
    );
    if (object.effectiveAt != null) {
      yield r'effective_at';
      yield serializers.serialize(
        object.effectiveAt,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
    if (object.reasonCode != null) {
      yield r'reason_code';
      yield serializers.serialize(
        object.reasonCode,
        specifiedType: const FullType.nullable(
          EnrolmentExitCorrectionViewReasonCodeEnum,
        ),
      );
    }
    if (object.reasonText != null) {
      yield r'reason_text';
      yield serializers.serialize(
        object.reasonText,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'recorded_at';
    yield serializers.serialize(
      object.recordedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EnrolmentExitCorrectionView object, {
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
    required EnrolmentExitCorrectionViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'correction_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.correctionId = valueDes;
          break;
        case r'corrects_exit_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.correctsExitId = valueDes;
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
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.effectiveAt = valueDes;
          break;
        case r'reason_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      EnrolmentExitCorrectionViewReasonCodeEnum,
                    ),
                  )
                  as EnrolmentExitCorrectionViewReasonCodeEnum?;
          if (valueDes == null) continue;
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
  EnrolmentExitCorrectionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EnrolmentExitCorrectionViewBuilder();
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

class EnrolmentExitCorrectionViewReasonCodeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'VOLUNTARY')
  static const EnrolmentExitCorrectionViewReasonCodeEnum VOLUNTARY =
      _$enrolmentExitCorrectionViewReasonCodeEnum_VOLUNTARY;

  static Serializer<EnrolmentExitCorrectionViewReasonCodeEnum> get serializer =>
      _$enrolmentExitCorrectionViewReasonCodeEnumSerializer;

  const EnrolmentExitCorrectionViewReasonCodeEnum._(String name) : super(name);

  static BuiltSet<EnrolmentExitCorrectionViewReasonCodeEnum> get values =>
      _$enrolmentExitCorrectionViewReasonCodeEnumValues;
  static EnrolmentExitCorrectionViewReasonCodeEnum valueOf(String name) =>
      _$enrolmentExitCorrectionViewReasonCodeEnumValueOf(name);
}
