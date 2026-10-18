//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'owner_network_stats_response_dto.g.dart';

/// OwnerNetworkStatsResponseDto
///
/// Properties:
/// * [totalSchools]
/// * [totalStudents]
/// * [totalStaff]
@BuiltValue()
abstract class OwnerNetworkStatsResponseDto
    implements
        Built<
          OwnerNetworkStatsResponseDto,
          OwnerNetworkStatsResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'totalSchools')
  num get totalSchools;

  @BuiltValueField(wireName: r'totalStudents')
  num get totalStudents;

  @BuiltValueField(wireName: r'totalStaff')
  num get totalStaff;

  OwnerNetworkStatsResponseDto._();

  factory OwnerNetworkStatsResponseDto([
    void updates(OwnerNetworkStatsResponseDtoBuilder b),
  ]) = _$OwnerNetworkStatsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OwnerNetworkStatsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OwnerNetworkStatsResponseDto> get serializer =>
      _$OwnerNetworkStatsResponseDtoSerializer();
}

class _$OwnerNetworkStatsResponseDtoSerializer
    implements PrimitiveSerializer<OwnerNetworkStatsResponseDto> {
  @override
  final Iterable<Type> types = const [
    OwnerNetworkStatsResponseDto,
    _$OwnerNetworkStatsResponseDto,
  ];

  @override
  final String wireName = r'OwnerNetworkStatsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OwnerNetworkStatsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'totalSchools';
    yield serializers.serialize(
      object.totalSchools,
      specifiedType: const FullType(num),
    );
    yield r'totalStudents';
    yield serializers.serialize(
      object.totalStudents,
      specifiedType: const FullType(num),
    );
    yield r'totalStaff';
    yield serializers.serialize(
      object.totalStaff,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OwnerNetworkStatsResponseDto object, {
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
    required OwnerNetworkStatsResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'totalSchools':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.totalSchools = valueDes;
          break;
        case r'totalStudents':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.totalStudents = valueDes;
          break;
        case r'totalStaff':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.totalStaff = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OwnerNetworkStatsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OwnerNetworkStatsResponseDtoBuilder();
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
