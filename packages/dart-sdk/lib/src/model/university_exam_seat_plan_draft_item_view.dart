//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_seat_plan_draft_item_view.g.dart';

/// UniversityExamSeatPlanDraftItemView
///
/// Properties:
/// * [kind]
/// * [registrationId] - Seat items only
/// * [seatNumber] - Seat items only
/// * [staffId] - Invigilator items only
@BuiltValue()
abstract class UniversityExamSeatPlanDraftItemView
    implements
        Built<
          UniversityExamSeatPlanDraftItemView,
          UniversityExamSeatPlanDraftItemViewBuilder
        > {
  @BuiltValueField(wireName: r'kind')
  UniversityExamSeatPlanDraftItemViewKindEnum get kind;
  // enum kindEnum {  seat,  invigilator,  };

  /// Seat items only
  @BuiltValueField(wireName: r'registration_id')
  String? get registrationId;

  /// Seat items only
  @BuiltValueField(wireName: r'seat_number')
  int? get seatNumber;

  /// Invigilator items only
  @BuiltValueField(wireName: r'staff_id')
  String? get staffId;

  UniversityExamSeatPlanDraftItemView._();

  factory UniversityExamSeatPlanDraftItemView([
    void updates(UniversityExamSeatPlanDraftItemViewBuilder b),
  ]) = _$UniversityExamSeatPlanDraftItemView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamSeatPlanDraftItemViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamSeatPlanDraftItemView> get serializer =>
      _$UniversityExamSeatPlanDraftItemViewSerializer();
}

class _$UniversityExamSeatPlanDraftItemViewSerializer
    implements PrimitiveSerializer<UniversityExamSeatPlanDraftItemView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamSeatPlanDraftItemView,
    _$UniversityExamSeatPlanDraftItemView,
  ];

  @override
  final String wireName = r'UniversityExamSeatPlanDraftItemView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamSeatPlanDraftItemView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(
        UniversityExamSeatPlanDraftItemViewKindEnum,
      ),
    );
    if (object.registrationId != null) {
      yield r'registration_id';
      yield serializers.serialize(
        object.registrationId,
        specifiedType: const FullType(String),
      );
    }
    if (object.seatNumber != null) {
      yield r'seat_number';
      yield serializers.serialize(
        object.seatNumber,
        specifiedType: const FullType(int),
      );
    }
    if (object.staffId != null) {
      yield r'staff_id';
      yield serializers.serialize(
        object.staffId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityExamSeatPlanDraftItemView object, {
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
    required UniversityExamSeatPlanDraftItemViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityExamSeatPlanDraftItemViewKindEnum,
                    ),
                  )
                  as UniversityExamSeatPlanDraftItemViewKindEnum;
          result.kind = valueDes;
          break;
        case r'registration_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.registrationId = valueDes;
          break;
        case r'seat_number':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.seatNumber = valueDes;
          break;
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityExamSeatPlanDraftItemView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamSeatPlanDraftItemViewBuilder();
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

class UniversityExamSeatPlanDraftItemViewKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'seat')
  static const UniversityExamSeatPlanDraftItemViewKindEnum seat =
      _$universityExamSeatPlanDraftItemViewKindEnum_seat;
  @BuiltValueEnumConst(wireName: r'invigilator')
  static const UniversityExamSeatPlanDraftItemViewKindEnum invigilator =
      _$universityExamSeatPlanDraftItemViewKindEnum_invigilator;

  static Serializer<UniversityExamSeatPlanDraftItemViewKindEnum>
  get serializer => _$universityExamSeatPlanDraftItemViewKindEnumSerializer;

  const UniversityExamSeatPlanDraftItemViewKindEnum._(String name)
    : super(name);

  static BuiltSet<UniversityExamSeatPlanDraftItemViewKindEnum> get values =>
      _$universityExamSeatPlanDraftItemViewKindEnumValues;
  static UniversityExamSeatPlanDraftItemViewKindEnum valueOf(String name) =>
      _$universityExamSeatPlanDraftItemViewKindEnumValueOf(name);
}
