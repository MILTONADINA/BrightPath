//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'onboarding_stats_dto.g.dart';

/// OnboardingStatsDto
///
/// Properties:
/// * [totalProfiles]
/// * [completedProfiles]
/// * [pendingVerification]
/// * [completionRate] - Percent, 0-100
@BuiltValue()
abstract class OnboardingStatsDto
    implements Built<OnboardingStatsDto, OnboardingStatsDtoBuilder> {
  @BuiltValueField(wireName: r'totalProfiles')
  int get totalProfiles;

  @BuiltValueField(wireName: r'completedProfiles')
  int get completedProfiles;

  @BuiltValueField(wireName: r'pendingVerification')
  int get pendingVerification;

  /// Percent, 0-100
  @BuiltValueField(wireName: r'completionRate')
  int get completionRate;

  OnboardingStatsDto._();

  factory OnboardingStatsDto([void updates(OnboardingStatsDtoBuilder b)]) =
      _$OnboardingStatsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OnboardingStatsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OnboardingStatsDto> get serializer =>
      _$OnboardingStatsDtoSerializer();
}

class _$OnboardingStatsDtoSerializer
    implements PrimitiveSerializer<OnboardingStatsDto> {
  @override
  final Iterable<Type> types = const [OnboardingStatsDto, _$OnboardingStatsDto];

  @override
  final String wireName = r'OnboardingStatsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OnboardingStatsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'totalProfiles';
    yield serializers.serialize(
      object.totalProfiles,
      specifiedType: const FullType(int),
    );
    yield r'completedProfiles';
    yield serializers.serialize(
      object.completedProfiles,
      specifiedType: const FullType(int),
    );
    yield r'pendingVerification';
    yield serializers.serialize(
      object.pendingVerification,
      specifiedType: const FullType(int),
    );
    yield r'completionRate';
    yield serializers.serialize(
      object.completionRate,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OnboardingStatsDto object, {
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
    required OnboardingStatsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'totalProfiles':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.totalProfiles = valueDes;
          break;
        case r'completedProfiles':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.completedProfiles = valueDes;
          break;
        case r'pendingVerification':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.pendingVerification = valueDes;
          break;
        case r'completionRate':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.completionRate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OnboardingStatsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OnboardingStatsDtoBuilder();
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
