//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'review_library_loss_dto.g.dart';

/// ReviewLibraryLossDto
///
/// Properties:
/// * [intentId] - Client-minted idempotency intent; a retry returns the first effect
/// * [expectedVersion] - The loss version this review saw
/// * [decision]
/// * [correctedKind] - REQUIRED when decision is CORRECT (the corrected kind); ignored for CONFIRM
/// * [notes]
@BuiltValue()
abstract class ReviewLibraryLossDto
    implements Built<ReviewLibraryLossDto, ReviewLibraryLossDtoBuilder> {
  /// Client-minted idempotency intent; a retry returns the first effect
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The loss version this review saw
  @BuiltValueField(wireName: r'expected_version')
  int get expectedVersion;

  @BuiltValueField(wireName: r'decision')
  ReviewLibraryLossDtoDecisionEnum get decision;
  // enum decisionEnum {  CONFIRM,  CORRECT,  };

  /// REQUIRED when decision is CORRECT (the corrected kind); ignored for CONFIRM
  @BuiltValueField(wireName: r'corrected_kind')
  ReviewLibraryLossDtoCorrectedKindEnum? get correctedKind;
  // enum correctedKindEnum {  LOST,  DAMAGED,  };

  @BuiltValueField(wireName: r'notes')
  String get notes;

  ReviewLibraryLossDto._();

  factory ReviewLibraryLossDto([void updates(ReviewLibraryLossDtoBuilder b)]) =
      _$ReviewLibraryLossDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReviewLibraryLossDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReviewLibraryLossDto> get serializer =>
      _$ReviewLibraryLossDtoSerializer();
}

class _$ReviewLibraryLossDtoSerializer
    implements PrimitiveSerializer<ReviewLibraryLossDto> {
  @override
  final Iterable<Type> types = const [
    ReviewLibraryLossDto,
    _$ReviewLibraryLossDto,
  ];

  @override
  final String wireName = r'ReviewLibraryLossDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReviewLibraryLossDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(int),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(ReviewLibraryLossDtoDecisionEnum),
    );
    if (object.correctedKind != null) {
      yield r'corrected_kind';
      yield serializers.serialize(
        object.correctedKind,
        specifiedType: const FullType(ReviewLibraryLossDtoCorrectedKindEnum),
      );
    }
    yield r'notes';
    yield serializers.serialize(
      object.notes,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReviewLibraryLossDto object, {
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
    required ReviewLibraryLossDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'expected_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.expectedVersion = valueDes;
          break;
        case r'decision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ReviewLibraryLossDtoDecisionEnum),
          ) as ReviewLibraryLossDtoDecisionEnum;
          result.decision = valueDes;
          break;
        case r'corrected_kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              ReviewLibraryLossDtoCorrectedKindEnum,
            ),
          ) as ReviewLibraryLossDtoCorrectedKindEnum;
          result.correctedKind = valueDes;
          break;
        case r'notes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.notes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReviewLibraryLossDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReviewLibraryLossDtoBuilder();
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

class ReviewLibraryLossDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CONFIRM')
  static const ReviewLibraryLossDtoDecisionEnum CONFIRM =
      _$reviewLibraryLossDtoDecisionEnum_CONFIRM;
  @BuiltValueEnumConst(wireName: r'CORRECT')
  static const ReviewLibraryLossDtoDecisionEnum CORRECT =
      _$reviewLibraryLossDtoDecisionEnum_CORRECT;

  static Serializer<ReviewLibraryLossDtoDecisionEnum> get serializer =>
      _$reviewLibraryLossDtoDecisionEnumSerializer;

  const ReviewLibraryLossDtoDecisionEnum._(String name) : super(name);

  static BuiltSet<ReviewLibraryLossDtoDecisionEnum> get values =>
      _$reviewLibraryLossDtoDecisionEnumValues;
  static ReviewLibraryLossDtoDecisionEnum valueOf(String name) =>
      _$reviewLibraryLossDtoDecisionEnumValueOf(name);
}

class ReviewLibraryLossDtoCorrectedKindEnum extends EnumClass {
  /// REQUIRED when decision is CORRECT (the corrected kind); ignored for CONFIRM
  @BuiltValueEnumConst(wireName: r'LOST')
  static const ReviewLibraryLossDtoCorrectedKindEnum LOST =
      _$reviewLibraryLossDtoCorrectedKindEnum_LOST;

  /// REQUIRED when decision is CORRECT (the corrected kind); ignored for CONFIRM
  @BuiltValueEnumConst(wireName: r'DAMAGED')
  static const ReviewLibraryLossDtoCorrectedKindEnum DAMAGED =
      _$reviewLibraryLossDtoCorrectedKindEnum_DAMAGED;

  static Serializer<ReviewLibraryLossDtoCorrectedKindEnum> get serializer =>
      _$reviewLibraryLossDtoCorrectedKindEnumSerializer;

  const ReviewLibraryLossDtoCorrectedKindEnum._(String name) : super(name);

  static BuiltSet<ReviewLibraryLossDtoCorrectedKindEnum> get values =>
      _$reviewLibraryLossDtoCorrectedKindEnumValues;
  static ReviewLibraryLossDtoCorrectedKindEnum valueOf(String name) =>
      _$reviewLibraryLossDtoCorrectedKindEnumValueOf(name);
}
