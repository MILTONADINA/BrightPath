//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_tertiary_waitlist_join_view.g.dart';

/// UniversityTertiaryWaitlistJoinView
///
/// Properties:
/// * [status]
/// * [offeringId]
/// * [studentId]
/// * [rank]
@BuiltValue()
abstract class UniversityTertiaryWaitlistJoinView
    implements
        Built<
          UniversityTertiaryWaitlistJoinView,
          UniversityTertiaryWaitlistJoinViewBuilder
        > {
  @BuiltValueField(wireName: r'status')
  UniversityTertiaryWaitlistJoinViewStatusEnum get status;
  // enum statusEnum {  joined,  replayed,  };

  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'rank')
  int get rank;

  UniversityTertiaryWaitlistJoinView._();

  factory UniversityTertiaryWaitlistJoinView([
    void updates(UniversityTertiaryWaitlistJoinViewBuilder b),
  ]) = _$UniversityTertiaryWaitlistJoinView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityTertiaryWaitlistJoinViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityTertiaryWaitlistJoinView> get serializer =>
      _$UniversityTertiaryWaitlistJoinViewSerializer();
}

class _$UniversityTertiaryWaitlistJoinViewSerializer
    implements PrimitiveSerializer<UniversityTertiaryWaitlistJoinView> {
  @override
  final Iterable<Type> types = const [
    UniversityTertiaryWaitlistJoinView,
    _$UniversityTertiaryWaitlistJoinView,
  ];

  @override
  final String wireName = r'UniversityTertiaryWaitlistJoinView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityTertiaryWaitlistJoinView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        UniversityTertiaryWaitlistJoinViewStatusEnum,
      ),
    );
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'rank';
    yield serializers.serialize(
      object.rank,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityTertiaryWaitlistJoinView object, {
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
    required UniversityTertiaryWaitlistJoinViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityTertiaryWaitlistJoinViewStatusEnum,
                    ),
                  )
                  as UniversityTertiaryWaitlistJoinViewStatusEnum;
          result.status = valueDes;
          break;
        case r'offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offeringId = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'rank':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.rank = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityTertiaryWaitlistJoinView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityTertiaryWaitlistJoinViewBuilder();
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

class UniversityTertiaryWaitlistJoinViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'joined')
  static const UniversityTertiaryWaitlistJoinViewStatusEnum joined =
      _$universityTertiaryWaitlistJoinViewStatusEnum_joined;
  @BuiltValueEnumConst(wireName: r'replayed')
  static const UniversityTertiaryWaitlistJoinViewStatusEnum replayed =
      _$universityTertiaryWaitlistJoinViewStatusEnum_replayed;

  static Serializer<UniversityTertiaryWaitlistJoinViewStatusEnum>
  get serializer => _$universityTertiaryWaitlistJoinViewStatusEnumSerializer;

  const UniversityTertiaryWaitlistJoinViewStatusEnum._(String name)
    : super(name);

  static BuiltSet<UniversityTertiaryWaitlistJoinViewStatusEnum> get values =>
      _$universityTertiaryWaitlistJoinViewStatusEnumValues;
  static UniversityTertiaryWaitlistJoinViewStatusEnum valueOf(String name) =>
      _$universityTertiaryWaitlistJoinViewStatusEnumValueOf(name);
}
