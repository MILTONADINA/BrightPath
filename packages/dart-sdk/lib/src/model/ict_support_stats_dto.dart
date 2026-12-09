//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_support_stats_dto.g.dart';

/// IctSupportStatsDto
///
/// Properties:
/// * [openTickets]
/// * [resolvedToday]
/// * [activeDevices] - Null when the caller holds no inventory read grant
/// * [criticalIssues]
@BuiltValue()
abstract class IctSupportStatsDto
    implements Built<IctSupportStatsDto, IctSupportStatsDtoBuilder> {
  @BuiltValueField(wireName: r'openTickets')
  int get openTickets;

  @BuiltValueField(wireName: r'resolvedToday')
  int get resolvedToday;

  /// Null when the caller holds no inventory read grant
  @BuiltValueField(wireName: r'activeDevices')
  int? get activeDevices;

  @BuiltValueField(wireName: r'criticalIssues')
  int get criticalIssues;

  IctSupportStatsDto._();

  factory IctSupportStatsDto([void updates(IctSupportStatsDtoBuilder b)]) =
      _$IctSupportStatsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IctSupportStatsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IctSupportStatsDto> get serializer =>
      _$IctSupportStatsDtoSerializer();
}

class _$IctSupportStatsDtoSerializer
    implements PrimitiveSerializer<IctSupportStatsDto> {
  @override
  final Iterable<Type> types = const [IctSupportStatsDto, _$IctSupportStatsDto];

  @override
  final String wireName = r'IctSupportStatsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IctSupportStatsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'openTickets';
    yield serializers.serialize(
      object.openTickets,
      specifiedType: const FullType(int),
    );
    yield r'resolvedToday';
    yield serializers.serialize(
      object.resolvedToday,
      specifiedType: const FullType(int),
    );
    yield r'activeDevices';
    yield object.activeDevices == null
        ? null
        : serializers.serialize(
            object.activeDevices,
            specifiedType: const FullType.nullable(int),
          );
    yield r'criticalIssues';
    yield serializers.serialize(
      object.criticalIssues,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IctSupportStatsDto object, {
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
    required IctSupportStatsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'openTickets':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.openTickets = valueDes;
          break;
        case r'resolvedToday':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.resolvedToday = valueDes;
          break;
        case r'activeDevices':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.activeDevices = valueDes;
          break;
        case r'criticalIssues':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.criticalIssues = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IctSupportStatsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IctSupportStatsDtoBuilder();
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
