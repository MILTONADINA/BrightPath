//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bulk_risk_score_dto.g.dart';

/// BulkRiskScoreDto
///
/// Properties:
/// * [studentIds]
@BuiltValue()
abstract class BulkRiskScoreDto
    implements Built<BulkRiskScoreDto, BulkRiskScoreDtoBuilder> {
  @BuiltValueField(wireName: r'studentIds')
  BuiltList<String> get studentIds;

  BulkRiskScoreDto._();

  factory BulkRiskScoreDto([void updates(BulkRiskScoreDtoBuilder b)]) =
      _$BulkRiskScoreDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BulkRiskScoreDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BulkRiskScoreDto> get serializer =>
      _$BulkRiskScoreDtoSerializer();
}

class _$BulkRiskScoreDtoSerializer
    implements PrimitiveSerializer<BulkRiskScoreDto> {
  @override
  final Iterable<Type> types = const [BulkRiskScoreDto, _$BulkRiskScoreDto];

  @override
  final String wireName = r'BulkRiskScoreDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BulkRiskScoreDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'studentIds';
    yield serializers.serialize(
      object.studentIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BulkRiskScoreDto object, {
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
    required BulkRiskScoreDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'studentIds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.studentIds.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BulkRiskScoreDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BulkRiskScoreDtoBuilder();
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
