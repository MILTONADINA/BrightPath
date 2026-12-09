//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'advanced_student_ranking_dto.g.dart';

/// AdvancedStudentRankingDto
///
/// Properties:
/// * [id]
/// * [name]
/// * [score]
/// * [rank]
@BuiltValue()
abstract class AdvancedStudentRankingDto
    implements
        Built<AdvancedStudentRankingDto, AdvancedStudentRankingDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'score')
  num get score;

  @BuiltValueField(wireName: r'rank')
  num get rank;

  AdvancedStudentRankingDto._();

  factory AdvancedStudentRankingDto([
    void updates(AdvancedStudentRankingDtoBuilder b),
  ]) = _$AdvancedStudentRankingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdvancedStudentRankingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdvancedStudentRankingDto> get serializer =>
      _$AdvancedStudentRankingDtoSerializer();
}

class _$AdvancedStudentRankingDtoSerializer
    implements PrimitiveSerializer<AdvancedStudentRankingDto> {
  @override
  final Iterable<Type> types = const [
    AdvancedStudentRankingDto,
    _$AdvancedStudentRankingDto,
  ];

  @override
  final String wireName = r'AdvancedStudentRankingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdvancedStudentRankingDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'score';
    yield serializers.serialize(
      object.score,
      specifiedType: const FullType(num),
    );
    yield r'rank';
    yield serializers.serialize(
      object.rank,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdvancedStudentRankingDto object, {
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
    required AdvancedStudentRankingDtoBuilder result,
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
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'score':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.score = valueDes;
          break;
        case r'rank':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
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
  AdvancedStudentRankingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdvancedStudentRankingDtoBuilder();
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
