//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'dashboard_stats_response_dto.g.dart';

/// DashboardStatsResponseDto
///
/// Properties:
/// * [totalStudents]
/// * [activeStudents]
/// * [totalStaff]
/// * [totalClasses]
/// * [attendanceRate]
/// * [passRate]
/// * [pendingInvites]
/// * [collectionRate] - Dimensionless whole-percent collection rate
/// * [revenue] - Exact decimal collected revenue; never a JSON number
/// * [currency]
@BuiltValue()
abstract class DashboardStatsResponseDto
    implements
        Built<DashboardStatsResponseDto, DashboardStatsResponseDtoBuilder> {
  @BuiltValueField(wireName: r'totalStudents')
  num get totalStudents;

  @BuiltValueField(wireName: r'activeStudents')
  num get activeStudents;

  @BuiltValueField(wireName: r'totalStaff')
  num get totalStaff;

  @BuiltValueField(wireName: r'totalClasses')
  num get totalClasses;

  @BuiltValueField(wireName: r'attendanceRate')
  JsonObject? get attendanceRate;

  @BuiltValueField(wireName: r'passRate')
  num get passRate;

  @BuiltValueField(wireName: r'pendingInvites')
  num get pendingInvites;

  /// Dimensionless whole-percent collection rate
  @BuiltValueField(wireName: r'collectionRate')
  num? get collectionRate;

  /// Exact decimal collected revenue; never a JSON number
  @BuiltValueField(wireName: r'revenue')
  String? get revenue;

  @BuiltValueField(wireName: r'currency')
  String? get currency;

  DashboardStatsResponseDto._();

  factory DashboardStatsResponseDto([
    void updates(DashboardStatsResponseDtoBuilder b),
  ]) = _$DashboardStatsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DashboardStatsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DashboardStatsResponseDto> get serializer =>
      _$DashboardStatsResponseDtoSerializer();
}

class _$DashboardStatsResponseDtoSerializer
    implements PrimitiveSerializer<DashboardStatsResponseDto> {
  @override
  final Iterable<Type> types = const [
    DashboardStatsResponseDto,
    _$DashboardStatsResponseDto,
  ];

  @override
  final String wireName = r'DashboardStatsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DashboardStatsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'totalStudents';
    yield serializers.serialize(
      object.totalStudents,
      specifiedType: const FullType(num),
    );
    yield r'activeStudents';
    yield serializers.serialize(
      object.activeStudents,
      specifiedType: const FullType(num),
    );
    yield r'totalStaff';
    yield serializers.serialize(
      object.totalStaff,
      specifiedType: const FullType(num),
    );
    yield r'totalClasses';
    yield serializers.serialize(
      object.totalClasses,
      specifiedType: const FullType(num),
    );
    yield r'attendanceRate';
    yield object.attendanceRate == null
        ? null
        : serializers.serialize(
            object.attendanceRate,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'passRate';
    yield serializers.serialize(
      object.passRate,
      specifiedType: const FullType(num),
    );
    yield r'pendingInvites';
    yield serializers.serialize(
      object.pendingInvites,
      specifiedType: const FullType(num),
    );
    if (object.collectionRate != null) {
      yield r'collectionRate';
      yield serializers.serialize(
        object.collectionRate,
        specifiedType: const FullType(num),
      );
    }
    if (object.revenue != null) {
      yield r'revenue';
      yield serializers.serialize(
        object.revenue,
        specifiedType: const FullType(String),
      );
    }
    if (object.currency != null) {
      yield r'currency';
      yield serializers.serialize(
        object.currency,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    DashboardStatsResponseDto object, {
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
    required DashboardStatsResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'totalStudents':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalStudents = valueDes;
          break;
        case r'activeStudents':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.activeStudents = valueDes;
          break;
        case r'totalStaff':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalStaff = valueDes;
          break;
        case r'totalClasses':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalClasses = valueDes;
          break;
        case r'attendanceRate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.attendanceRate = valueDes;
          break;
        case r'passRate':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.passRate = valueDes;
          break;
        case r'pendingInvites':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.pendingInvites = valueDes;
          break;
        case r'collectionRate':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.collectionRate = valueDes;
          break;
        case r'revenue':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.revenue = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DashboardStatsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DashboardStatsResponseDtoBuilder();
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
