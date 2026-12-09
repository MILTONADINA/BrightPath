//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_placement_supervisor_placement_dto.g.dart';

/// TvetPlacementSupervisorPlacementDto
///
/// Properties:
/// * [id]
/// * [status]
/// * [startDate]
/// * [endDate]
/// * [assignmentId] - Current assignment of the caller
@BuiltValue()
abstract class TvetPlacementSupervisorPlacementDto
    implements
        Built<
          TvetPlacementSupervisorPlacementDto,
          TvetPlacementSupervisorPlacementDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'start_date')
  Date get startDate;

  @BuiltValueField(wireName: r'end_date')
  Date get endDate;

  /// Current assignment of the caller
  @BuiltValueField(wireName: r'assignment_id')
  String get assignmentId;

  TvetPlacementSupervisorPlacementDto._();

  factory TvetPlacementSupervisorPlacementDto([
    void updates(TvetPlacementSupervisorPlacementDtoBuilder b),
  ]) = _$TvetPlacementSupervisorPlacementDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetPlacementSupervisorPlacementDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetPlacementSupervisorPlacementDto> get serializer =>
      _$TvetPlacementSupervisorPlacementDtoSerializer();
}

class _$TvetPlacementSupervisorPlacementDtoSerializer
    implements PrimitiveSerializer<TvetPlacementSupervisorPlacementDto> {
  @override
  final Iterable<Type> types = const [
    TvetPlacementSupervisorPlacementDto,
    _$TvetPlacementSupervisorPlacementDto,
  ];

  @override
  final String wireName = r'TvetPlacementSupervisorPlacementDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetPlacementSupervisorPlacementDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'start_date';
    yield serializers.serialize(
      object.startDate,
      specifiedType: const FullType(Date),
    );
    yield r'end_date';
    yield serializers.serialize(
      object.endDate,
      specifiedType: const FullType(Date),
    );
    yield r'assignment_id';
    yield serializers.serialize(
      object.assignmentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetPlacementSupervisorPlacementDto object, {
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
    required TvetPlacementSupervisorPlacementDtoBuilder result,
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'start_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.startDate = valueDes;
          break;
        case r'end_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.endDate = valueDes;
          break;
        case r'assignment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assignmentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetPlacementSupervisorPlacementDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetPlacementSupervisorPlacementDtoBuilder();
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
