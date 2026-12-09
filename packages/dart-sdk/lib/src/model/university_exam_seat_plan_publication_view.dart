//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_seat_plan_publication_view.g.dart';

/// UniversityExamSeatPlanPublicationView
///
/// Properties:
/// * [id]
/// * [planVersion]
/// * [status]
/// * [seatCount] - Present on the first publication; absent on a replay
/// * [replayed]
@BuiltValue()
abstract class UniversityExamSeatPlanPublicationView
    implements
        Built<
          UniversityExamSeatPlanPublicationView,
          UniversityExamSeatPlanPublicationViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'plan_version')
  int get planVersion;

  @BuiltValueField(wireName: r'status')
  UniversityExamSeatPlanPublicationViewStatusEnum get status;
  // enum statusEnum {  published,  };

  /// Present on the first publication; absent on a replay
  @BuiltValueField(wireName: r'seat_count')
  int? get seatCount;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  UniversityExamSeatPlanPublicationView._();

  factory UniversityExamSeatPlanPublicationView([
    void updates(UniversityExamSeatPlanPublicationViewBuilder b),
  ]) = _$UniversityExamSeatPlanPublicationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamSeatPlanPublicationViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamSeatPlanPublicationView> get serializer =>
      _$UniversityExamSeatPlanPublicationViewSerializer();
}

class _$UniversityExamSeatPlanPublicationViewSerializer
    implements PrimitiveSerializer<UniversityExamSeatPlanPublicationView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamSeatPlanPublicationView,
    _$UniversityExamSeatPlanPublicationView,
  ];

  @override
  final String wireName = r'UniversityExamSeatPlanPublicationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamSeatPlanPublicationView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'plan_version';
    yield serializers.serialize(
      object.planVersion,
      specifiedType: const FullType(int),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        UniversityExamSeatPlanPublicationViewStatusEnum,
      ),
    );
    if (object.seatCount != null) {
      yield r'seat_count';
      yield serializers.serialize(
        object.seatCount,
        specifiedType: const FullType(int),
      );
    }
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityExamSeatPlanPublicationView object, {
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
    required UniversityExamSeatPlanPublicationViewBuilder result,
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
        case r'plan_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.planVersion = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityExamSeatPlanPublicationViewStatusEnum,
                    ),
                  )
                  as UniversityExamSeatPlanPublicationViewStatusEnum;
          result.status = valueDes;
          break;
        case r'seat_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.seatCount = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityExamSeatPlanPublicationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamSeatPlanPublicationViewBuilder();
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

class UniversityExamSeatPlanPublicationViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'published')
  static const UniversityExamSeatPlanPublicationViewStatusEnum published =
      _$universityExamSeatPlanPublicationViewStatusEnum_published;

  static Serializer<UniversityExamSeatPlanPublicationViewStatusEnum>
  get serializer => _$universityExamSeatPlanPublicationViewStatusEnumSerializer;

  const UniversityExamSeatPlanPublicationViewStatusEnum._(String name)
    : super(name);

  static BuiltSet<UniversityExamSeatPlanPublicationViewStatusEnum> get values =>
      _$universityExamSeatPlanPublicationViewStatusEnumValues;
  static UniversityExamSeatPlanPublicationViewStatusEnum valueOf(String name) =>
      _$universityExamSeatPlanPublicationViewStatusEnumValueOf(name);
}
