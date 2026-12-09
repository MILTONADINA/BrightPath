//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_leave_rating_dto.g.dart';

/// WorkLeaveRatingDto
///
/// Properties:
/// * [criterionCode]
/// * [rating]
@BuiltValue()
abstract class WorkLeaveRatingDto
    implements Built<WorkLeaveRatingDto, WorkLeaveRatingDtoBuilder> {
  @BuiltValueField(wireName: r'criterion_code')
  String get criterionCode;

  @BuiltValueField(wireName: r'rating')
  String get rating;

  WorkLeaveRatingDto._();

  factory WorkLeaveRatingDto([void updates(WorkLeaveRatingDtoBuilder b)]) =
      _$WorkLeaveRatingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkLeaveRatingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkLeaveRatingDto> get serializer =>
      _$WorkLeaveRatingDtoSerializer();
}

class _$WorkLeaveRatingDtoSerializer
    implements PrimitiveSerializer<WorkLeaveRatingDto> {
  @override
  final Iterable<Type> types = const [WorkLeaveRatingDto, _$WorkLeaveRatingDto];

  @override
  final String wireName = r'WorkLeaveRatingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkLeaveRatingDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'criterion_code';
    yield serializers.serialize(
      object.criterionCode,
      specifiedType: const FullType(String),
    );
    yield r'rating';
    yield serializers.serialize(
      object.rating,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkLeaveRatingDto object, {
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
    required WorkLeaveRatingDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'criterion_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.criterionCode = valueDes;
          break;
        case r'rating':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.rating = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkLeaveRatingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkLeaveRatingDtoBuilder();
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
