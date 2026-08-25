//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_hearing_dto.g.dart';

/// CreateHearingDto
///
/// Properties:
/// * [incidentId] - Related incident ID
/// * [hearingDate] - Hearing date
/// * [decision] - Decision status
/// * [panelMembers] - Panel members (array of names/roles)
/// * [venue] - Hearing venue/location
/// * [hearingTime] - Hearing time (HH:mm or HH:mm:ss)
/// * [decisionRationale] - Decision rationale
/// * [presidedBy] - Presided by user ID
@BuiltValue()
abstract class CreateHearingDto
    implements Built<CreateHearingDto, CreateHearingDtoBuilder> {
  /// Related incident ID
  @BuiltValueField(wireName: r'incident_id')
  String get incidentId;

  /// Hearing date
  @BuiltValueField(wireName: r'hearing_date')
  String get hearingDate;

  /// Decision status
  @BuiltValueField(wireName: r'decision')
  String get decision;

  /// Panel members (array of names/roles)
  @BuiltValueField(wireName: r'panel_members')
  BuiltList<String> get panelMembers;

  /// Hearing venue/location
  @BuiltValueField(wireName: r'venue')
  String? get venue;

  /// Hearing time (HH:mm or HH:mm:ss)
  @BuiltValueField(wireName: r'hearing_time')
  String? get hearingTime;

  /// Decision rationale
  @BuiltValueField(wireName: r'decision_rationale')
  String? get decisionRationale;

  /// Presided by user ID
  @BuiltValueField(wireName: r'presided_by')
  String? get presidedBy;

  CreateHearingDto._();

  factory CreateHearingDto([void updates(CreateHearingDtoBuilder b)]) =
      _$CreateHearingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateHearingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateHearingDto> get serializer =>
      _$CreateHearingDtoSerializer();
}

class _$CreateHearingDtoSerializer
    implements PrimitiveSerializer<CreateHearingDto> {
  @override
  final Iterable<Type> types = const [CreateHearingDto, _$CreateHearingDto];

  @override
  final String wireName = r'CreateHearingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateHearingDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'incident_id';
    yield serializers.serialize(
      object.incidentId,
      specifiedType: const FullType(String),
    );
    yield r'hearing_date';
    yield serializers.serialize(
      object.hearingDate,
      specifiedType: const FullType(String),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(String),
    );
    yield r'panel_members';
    yield serializers.serialize(
      object.panelMembers,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    if (object.venue != null) {
      yield r'venue';
      yield serializers.serialize(
        object.venue,
        specifiedType: const FullType(String),
      );
    }
    if (object.hearingTime != null) {
      yield r'hearing_time';
      yield serializers.serialize(
        object.hearingTime,
        specifiedType: const FullType(String),
      );
    }
    if (object.decisionRationale != null) {
      yield r'decision_rationale';
      yield serializers.serialize(
        object.decisionRationale,
        specifiedType: const FullType(String),
      );
    }
    if (object.presidedBy != null) {
      yield r'presided_by';
      yield serializers.serialize(
        object.presidedBy,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateHearingDto object, {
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
    required CreateHearingDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'incident_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.incidentId = valueDes;
          break;
        case r'hearing_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.hearingDate = valueDes;
          break;
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decision = valueDes;
          break;
        case r'panel_members':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.panelMembers.replace(valueDes);
          break;
        case r'venue':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.venue = valueDes;
          break;
        case r'hearing_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.hearingTime = valueDes;
          break;
        case r'decision_rationale':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decisionRationale = valueDes;
          break;
        case r'presided_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.presidedBy = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateHearingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateHearingDtoBuilder();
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
