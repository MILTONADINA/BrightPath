//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_stats_response_dto.g.dart';

/// PlatformStatsResponseDto
///
/// Properties:
/// * [totalTenants]
/// * [activeTenants]
/// * [totalUsers]
/// * [monthlyRevenue] - Exact fixed-decimal money string; never a JSON number
@BuiltValue()
abstract class PlatformStatsResponseDto
    implements
        Built<PlatformStatsResponseDto, PlatformStatsResponseDtoBuilder> {
  @BuiltValueField(wireName: r'totalTenants')
  num get totalTenants;

  @BuiltValueField(wireName: r'activeTenants')
  num get activeTenants;

  @BuiltValueField(wireName: r'totalUsers')
  num get totalUsers;

  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'monthlyRevenue')
  String get monthlyRevenue;

  PlatformStatsResponseDto._();

  factory PlatformStatsResponseDto([
    void updates(PlatformStatsResponseDtoBuilder b),
  ]) = _$PlatformStatsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformStatsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformStatsResponseDto> get serializer =>
      _$PlatformStatsResponseDtoSerializer();
}

class _$PlatformStatsResponseDtoSerializer
    implements PrimitiveSerializer<PlatformStatsResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlatformStatsResponseDto,
    _$PlatformStatsResponseDto,
  ];

  @override
  final String wireName = r'PlatformStatsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformStatsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'totalTenants';
    yield serializers.serialize(
      object.totalTenants,
      specifiedType: const FullType(num),
    );
    yield r'activeTenants';
    yield serializers.serialize(
      object.activeTenants,
      specifiedType: const FullType(num),
    );
    yield r'totalUsers';
    yield serializers.serialize(
      object.totalUsers,
      specifiedType: const FullType(num),
    );
    yield r'monthlyRevenue';
    yield serializers.serialize(
      object.monthlyRevenue,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformStatsResponseDto object, {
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
    required PlatformStatsResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'totalTenants':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalTenants = valueDes;
          break;
        case r'activeTenants':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.activeTenants = valueDes;
          break;
        case r'totalUsers':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalUsers = valueDes;
          break;
        case r'monthlyRevenue':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.monthlyRevenue = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlatformStatsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformStatsResponseDtoBuilder();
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
