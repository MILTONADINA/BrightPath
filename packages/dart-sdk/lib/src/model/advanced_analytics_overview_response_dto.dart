//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/advanced_overview_scope_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/advanced_overview_figures_dto.dart';
import 'package:brightpath_api/src/model/advanced_student_ranking_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'advanced_analytics_overview_response_dto.g.dart';

/// AdvancedAnalyticsOverviewResponseDto
///
/// Properties:
/// * [scope]
/// * [overview]
/// * [studentRankings]
@BuiltValue()
abstract class AdvancedAnalyticsOverviewResponseDto
    implements
        Built<
          AdvancedAnalyticsOverviewResponseDto,
          AdvancedAnalyticsOverviewResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'scope')
  AdvancedOverviewScopeDto get scope;

  @BuiltValueField(wireName: r'overview')
  AdvancedOverviewFiguresDto get overview;

  @BuiltValueField(wireName: r'studentRankings')
  BuiltList<AdvancedStudentRankingDto> get studentRankings;

  AdvancedAnalyticsOverviewResponseDto._();

  factory AdvancedAnalyticsOverviewResponseDto([
    void updates(AdvancedAnalyticsOverviewResponseDtoBuilder b),
  ]) = _$AdvancedAnalyticsOverviewResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdvancedAnalyticsOverviewResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdvancedAnalyticsOverviewResponseDto> get serializer =>
      _$AdvancedAnalyticsOverviewResponseDtoSerializer();
}

class _$AdvancedAnalyticsOverviewResponseDtoSerializer
    implements PrimitiveSerializer<AdvancedAnalyticsOverviewResponseDto> {
  @override
  final Iterable<Type> types = const [
    AdvancedAnalyticsOverviewResponseDto,
    _$AdvancedAnalyticsOverviewResponseDto,
  ];

  @override
  final String wireName = r'AdvancedAnalyticsOverviewResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdvancedAnalyticsOverviewResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'scope';
    yield serializers.serialize(
      object.scope,
      specifiedType: const FullType(AdvancedOverviewScopeDto),
    );
    yield r'overview';
    yield serializers.serialize(
      object.overview,
      specifiedType: const FullType(AdvancedOverviewFiguresDto),
    );
    yield r'studentRankings';
    yield serializers.serialize(
      object.studentRankings,
      specifiedType: const FullType(BuiltList, [
        FullType(AdvancedStudentRankingDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdvancedAnalyticsOverviewResponseDto object, {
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
    required AdvancedAnalyticsOverviewResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'scope':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AdvancedOverviewScopeDto),
                  )
                  as AdvancedOverviewScopeDto;
          result.scope.replace(valueDes);
          break;
        case r'overview':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AdvancedOverviewFiguresDto),
                  )
                  as AdvancedOverviewFiguresDto;
          result.overview.replace(valueDes);
          break;
        case r'studentRankings':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AdvancedStudentRankingDto),
                    ]),
                  )
                  as BuiltList<AdvancedStudentRankingDto>;
          result.studentRankings.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdvancedAnalyticsOverviewResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdvancedAnalyticsOverviewResponseDtoBuilder();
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
