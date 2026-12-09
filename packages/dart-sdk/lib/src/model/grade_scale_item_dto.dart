//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grade_scale_item_dto.g.dart';

/// GradeScaleItemDto
///
/// Properties:
/// * [grade] - Grade label (e.g. A, B+, Fail)
/// * [minScore] - Minimum score for this grade band (0-100)
/// * [maxScore] - Maximum score for this grade band (0-100)
/// * [points] - Points awarded for this grade
/// * [description] - Description of the grade band
/// * [isActive] - Whether the band is active
@BuiltValue()
abstract class GradeScaleItemDto
    implements Built<GradeScaleItemDto, GradeScaleItemDtoBuilder> {
  /// Grade label (e.g. A, B+, Fail)
  @BuiltValueField(wireName: r'grade')
  String get grade;

  /// Minimum score for this grade band (0-100)
  @BuiltValueField(wireName: r'min_score')
  num get minScore;

  /// Maximum score for this grade band (0-100)
  @BuiltValueField(wireName: r'max_score')
  num get maxScore;

  /// Points awarded for this grade
  @BuiltValueField(wireName: r'points')
  num get points;

  /// Description of the grade band
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Whether the band is active
  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  GradeScaleItemDto._();

  factory GradeScaleItemDto([void updates(GradeScaleItemDtoBuilder b)]) =
      _$GradeScaleItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GradeScaleItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GradeScaleItemDto> get serializer =>
      _$GradeScaleItemDtoSerializer();
}

class _$GradeScaleItemDtoSerializer
    implements PrimitiveSerializer<GradeScaleItemDto> {
  @override
  final Iterable<Type> types = const [GradeScaleItemDto, _$GradeScaleItemDto];

  @override
  final String wireName = r'GradeScaleItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GradeScaleItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'grade';
    yield serializers.serialize(
      object.grade,
      specifiedType: const FullType(String),
    );
    yield r'min_score';
    yield serializers.serialize(
      object.minScore,
      specifiedType: const FullType(num),
    );
    yield r'max_score';
    yield serializers.serialize(
      object.maxScore,
      specifiedType: const FullType(num),
    );
    yield r'points';
    yield serializers.serialize(
      object.points,
      specifiedType: const FullType(num),
    );
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.isActive != null) {
      yield r'is_active';
      yield serializers.serialize(
        object.isActive,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    GradeScaleItemDto object, {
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
    required GradeScaleItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'grade':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.grade = valueDes;
          break;
        case r'min_score':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.minScore = valueDes;
          break;
        case r'max_score':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxScore = valueDes;
          break;
        case r'points':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.points = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'is_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isActive = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GradeScaleItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GradeScaleItemDtoBuilder();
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
