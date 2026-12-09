//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_seat_plan_item_view.g.dart';

/// UniversityExamSeatPlanItemView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [planId]
/// * [kind]
/// * [registrationId]
/// * [seatNumber]
/// * [staffId]
/// * [createdAt]
@BuiltValue()
abstract class UniversityExamSeatPlanItemView
    implements
        Built<
          UniversityExamSeatPlanItemView,
          UniversityExamSeatPlanItemViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'plan_id')
  String get planId;

  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'registration_id')
  String? get registrationId;

  @BuiltValueField(wireName: r'seat_number')
  int? get seatNumber;

  @BuiltValueField(wireName: r'staff_id')
  String? get staffId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  UniversityExamSeatPlanItemView._();

  factory UniversityExamSeatPlanItemView([
    void updates(UniversityExamSeatPlanItemViewBuilder b),
  ]) = _$UniversityExamSeatPlanItemView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamSeatPlanItemViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamSeatPlanItemView> get serializer =>
      _$UniversityExamSeatPlanItemViewSerializer();
}

class _$UniversityExamSeatPlanItemViewSerializer
    implements PrimitiveSerializer<UniversityExamSeatPlanItemView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamSeatPlanItemView,
    _$UniversityExamSeatPlanItemView,
  ];

  @override
  final String wireName = r'UniversityExamSeatPlanItemView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamSeatPlanItemView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'plan_id';
    yield serializers.serialize(
      object.planId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    yield r'registration_id';
    yield object.registrationId == null
        ? null
        : serializers.serialize(
            object.registrationId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'seat_number';
    yield object.seatNumber == null
        ? null
        : serializers.serialize(
            object.seatNumber,
            specifiedType: const FullType.nullable(int),
          );
    yield r'staff_id';
    yield object.staffId == null
        ? null
        : serializers.serialize(
            object.staffId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityExamSeatPlanItemView object, {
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
    required UniversityExamSeatPlanItemViewBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'plan_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.planId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
          break;
        case r'registration_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.registrationId = valueDes;
          break;
        case r'seat_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.seatNumber = valueDes;
          break;
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.staffId = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityExamSeatPlanItemView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamSeatPlanItemViewBuilder();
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
