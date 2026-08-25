//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'portal_milestone_progress_dto.g.dart';

/// PortalMilestoneProgressDto
///
/// Properties:
/// * [milestoneId] - Milestone identifier
/// * [status] - Milestone status
/// * [notes] - Notes on milestone progress
@BuiltValue()
abstract class PortalMilestoneProgressDto
    implements
        Built<PortalMilestoneProgressDto, PortalMilestoneProgressDtoBuilder> {
  /// Milestone identifier
  @BuiltValueField(wireName: r'milestoneId')
  String get milestoneId;

  /// Milestone status
  @BuiltValueField(wireName: r'status')
  String get status;

  /// Notes on milestone progress
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  PortalMilestoneProgressDto._();

  factory PortalMilestoneProgressDto([
    void updates(PortalMilestoneProgressDtoBuilder b),
  ]) = _$PortalMilestoneProgressDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PortalMilestoneProgressDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PortalMilestoneProgressDto> get serializer =>
      _$PortalMilestoneProgressDtoSerializer();
}

class _$PortalMilestoneProgressDtoSerializer
    implements PrimitiveSerializer<PortalMilestoneProgressDto> {
  @override
  final Iterable<Type> types = const [
    PortalMilestoneProgressDto,
    _$PortalMilestoneProgressDto,
  ];

  @override
  final String wireName = r'PortalMilestoneProgressDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PortalMilestoneProgressDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'milestoneId';
    yield serializers.serialize(
      object.milestoneId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PortalMilestoneProgressDto object, {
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
    required PortalMilestoneProgressDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'milestoneId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.milestoneId = valueDes;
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
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PortalMilestoneProgressDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PortalMilestoneProgressDtoBuilder();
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
