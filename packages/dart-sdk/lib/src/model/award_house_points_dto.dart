//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'award_house_points_dto.g.dart';

/// AwardHousePointsDto
///
/// Properties:
/// * [studentId] - Student who earned the points
/// * [points] - Points to award
/// * [reason] - Reason for awarding points
/// * [category] - Category (academic, sports, discipline, etc.)
@BuiltValue()
abstract class AwardHousePointsDto
    implements Built<AwardHousePointsDto, AwardHousePointsDtoBuilder> {
  /// Student who earned the points
  @BuiltValueField(wireName: r'studentId')
  String? get studentId;

  /// Points to award
  @BuiltValueField(wireName: r'points')
  num get points;

  /// Reason for awarding points
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Category (academic, sports, discipline, etc.)
  @BuiltValueField(wireName: r'category')
  String? get category;

  AwardHousePointsDto._();

  factory AwardHousePointsDto([void updates(AwardHousePointsDtoBuilder b)]) =
      _$AwardHousePointsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AwardHousePointsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AwardHousePointsDto> get serializer =>
      _$AwardHousePointsDtoSerializer();
}

class _$AwardHousePointsDtoSerializer
    implements PrimitiveSerializer<AwardHousePointsDto> {
  @override
  final Iterable<Type> types = const [
    AwardHousePointsDto,
    _$AwardHousePointsDto,
  ];

  @override
  final String wireName = r'AwardHousePointsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AwardHousePointsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.studentId != null) {
      yield r'studentId';
      yield serializers.serialize(
        object.studentId,
        specifiedType: const FullType(String),
      );
    }
    yield r'points';
    yield serializers.serialize(
      object.points,
      specifiedType: const FullType(num),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.category != null) {
      yield r'category';
      yield serializers.serialize(
        object.category,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AwardHousePointsDto object, {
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
    required AwardHousePointsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'studentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'points':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.points = valueDes;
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
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.category = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AwardHousePointsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AwardHousePointsDtoBuilder();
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
