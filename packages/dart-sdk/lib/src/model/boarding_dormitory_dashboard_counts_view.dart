//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_dormitory_dashboard_counts_view.g.dart';

/// BoardingDormitoryDashboardCountsView
///
/// Properties:
/// * [capacity]
/// * [rooms]
/// * [placements]
/// * [pendingLeaveRequests]
/// * [leaveNotReturned]
/// * [overdueNotArrived]
@BuiltValue()
abstract class BoardingDormitoryDashboardCountsView
    implements
        Built<
          BoardingDormitoryDashboardCountsView,
          BoardingDormitoryDashboardCountsViewBuilder
        > {
  @BuiltValueField(wireName: r'capacity')
  int get capacity;

  @BuiltValueField(wireName: r'rooms')
  int get rooms;

  @BuiltValueField(wireName: r'placements')
  int get placements;

  @BuiltValueField(wireName: r'pending_leave_requests')
  int get pendingLeaveRequests;

  @BuiltValueField(wireName: r'leave_not_returned')
  int get leaveNotReturned;

  @BuiltValueField(wireName: r'overdue_not_arrived')
  int get overdueNotArrived;

  BoardingDormitoryDashboardCountsView._();

  factory BoardingDormitoryDashboardCountsView([
    void updates(BoardingDormitoryDashboardCountsViewBuilder b),
  ]) = _$BoardingDormitoryDashboardCountsView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingDormitoryDashboardCountsViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingDormitoryDashboardCountsView> get serializer =>
      _$BoardingDormitoryDashboardCountsViewSerializer();
}

class _$BoardingDormitoryDashboardCountsViewSerializer
    implements PrimitiveSerializer<BoardingDormitoryDashboardCountsView> {
  @override
  final Iterable<Type> types = const [
    BoardingDormitoryDashboardCountsView,
    _$BoardingDormitoryDashboardCountsView,
  ];

  @override
  final String wireName = r'BoardingDormitoryDashboardCountsView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingDormitoryDashboardCountsView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'capacity';
    yield serializers.serialize(
      object.capacity,
      specifiedType: const FullType(int),
    );
    yield r'rooms';
    yield serializers.serialize(
      object.rooms,
      specifiedType: const FullType(int),
    );
    yield r'placements';
    yield serializers.serialize(
      object.placements,
      specifiedType: const FullType(int),
    );
    yield r'pending_leave_requests';
    yield serializers.serialize(
      object.pendingLeaveRequests,
      specifiedType: const FullType(int),
    );
    yield r'leave_not_returned';
    yield serializers.serialize(
      object.leaveNotReturned,
      specifiedType: const FullType(int),
    );
    yield r'overdue_not_arrived';
    yield serializers.serialize(
      object.overdueNotArrived,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BoardingDormitoryDashboardCountsView object, {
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
    required BoardingDormitoryDashboardCountsViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'capacity':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.capacity = valueDes;
          break;
        case r'rooms':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.rooms = valueDes;
          break;
        case r'placements':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.placements = valueDes;
          break;
        case r'pending_leave_requests':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.pendingLeaveRequests = valueDes;
          break;
        case r'leave_not_returned':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.leaveNotReturned = valueDes;
          break;
        case r'overdue_not_arrived':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.overdueNotArrived = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BoardingDormitoryDashboardCountsView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingDormitoryDashboardCountsViewBuilder();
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
