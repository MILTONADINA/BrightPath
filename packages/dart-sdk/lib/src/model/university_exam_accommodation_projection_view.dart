//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_accommodation_projection_view.g.dart';

/// UniversityExamAccommodationProjectionView
///
/// Properties:
/// * [registrationId]
/// * [seatNumber]
/// * [status]
/// * [operationalAdjustments] - Approved operational adjustments only; empty unless approved
/// * [decisionVersion]
@BuiltValue()
abstract class UniversityExamAccommodationProjectionView
    implements
        Built<
          UniversityExamAccommodationProjectionView,
          UniversityExamAccommodationProjectionViewBuilder
        > {
  @BuiltValueField(wireName: r'registration_id')
  String get registrationId;

  @BuiltValueField(wireName: r'seat_number')
  int get seatNumber;

  @BuiltValueField(wireName: r'status')
  UniversityExamAccommodationProjectionViewStatusEnum get status;
  // enum statusEnum {  none,  approved,  withdrawn,  };

  /// Approved operational adjustments only; empty unless approved
  @BuiltValueField(wireName: r'operational_adjustments')
  BuiltList<String> get operationalAdjustments;

  @BuiltValueField(wireName: r'decision_version')
  int? get decisionVersion;

  UniversityExamAccommodationProjectionView._();

  factory UniversityExamAccommodationProjectionView([
    void updates(UniversityExamAccommodationProjectionViewBuilder b),
  ]) = _$UniversityExamAccommodationProjectionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamAccommodationProjectionViewBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamAccommodationProjectionView> get serializer =>
      _$UniversityExamAccommodationProjectionViewSerializer();
}

class _$UniversityExamAccommodationProjectionViewSerializer
    implements PrimitiveSerializer<UniversityExamAccommodationProjectionView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamAccommodationProjectionView,
    _$UniversityExamAccommodationProjectionView,
  ];

  @override
  final String wireName = r'UniversityExamAccommodationProjectionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamAccommodationProjectionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'registration_id';
    yield serializers.serialize(
      object.registrationId,
      specifiedType: const FullType(String),
    );
    yield r'seat_number';
    yield serializers.serialize(
      object.seatNumber,
      specifiedType: const FullType(int),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        UniversityExamAccommodationProjectionViewStatusEnum,
      ),
    );
    yield r'operational_adjustments';
    yield serializers.serialize(
      object.operationalAdjustments,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'decision_version';
    yield object.decisionVersion == null
        ? null
        : serializers.serialize(
            object.decisionVersion,
            specifiedType: const FullType.nullable(int),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityExamAccommodationProjectionView object, {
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
    required UniversityExamAccommodationProjectionViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityExamAccommodationProjectionViewStatusEnum,
                    ),
                  )
                  as UniversityExamAccommodationProjectionViewStatusEnum;
          result.status = valueDes;
          break;
        case r'operational_adjustments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.operationalAdjustments.replace(valueDes);
          break;
        case r'decision_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.decisionVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityExamAccommodationProjectionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamAccommodationProjectionViewBuilder();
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

class UniversityExamAccommodationProjectionViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'none')
  static const UniversityExamAccommodationProjectionViewStatusEnum none =
      _$universityExamAccommodationProjectionViewStatusEnum_none;
  @BuiltValueEnumConst(wireName: r'approved')
  static const UniversityExamAccommodationProjectionViewStatusEnum approved =
      _$universityExamAccommodationProjectionViewStatusEnum_approved;
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const UniversityExamAccommodationProjectionViewStatusEnum withdrawn =
      _$universityExamAccommodationProjectionViewStatusEnum_withdrawn;

  static Serializer<UniversityExamAccommodationProjectionViewStatusEnum>
  get serializer =>
      _$universityExamAccommodationProjectionViewStatusEnumSerializer;

  const UniversityExamAccommodationProjectionViewStatusEnum._(String name)
    : super(name);

  static BuiltSet<UniversityExamAccommodationProjectionViewStatusEnum>
  get values => _$universityExamAccommodationProjectionViewStatusEnumValues;
  static UniversityExamAccommodationProjectionViewStatusEnum valueOf(
    String name,
  ) => _$universityExamAccommodationProjectionViewStatusEnumValueOf(name);
}
