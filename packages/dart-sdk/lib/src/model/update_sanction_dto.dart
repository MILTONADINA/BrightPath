//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_sanction_dto.g.dart';

/// UpdateSanctionDto
///
/// Properties:
/// * [sanctionType] - Type of sanction
/// * [status] - Status
/// * [startDate] - Start date
/// * [endDate] - End date
/// * [notes] - Notes
@BuiltValue()
abstract class UpdateSanctionDto
    implements Built<UpdateSanctionDto, UpdateSanctionDtoBuilder> {
  /// Type of sanction
  @BuiltValueField(wireName: r'sanction_type')
  String? get sanctionType;

  /// Status
  @BuiltValueField(wireName: r'status')
  String? get status;

  /// Start date
  @BuiltValueField(wireName: r'start_date')
  String? get startDate;

  /// End date
  @BuiltValueField(wireName: r'end_date')
  String? get endDate;

  /// Notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  UpdateSanctionDto._();

  factory UpdateSanctionDto([void updates(UpdateSanctionDtoBuilder b)]) =
      _$UpdateSanctionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateSanctionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateSanctionDto> get serializer =>
      _$UpdateSanctionDtoSerializer();
}

class _$UpdateSanctionDtoSerializer
    implements PrimitiveSerializer<UpdateSanctionDto> {
  @override
  final Iterable<Type> types = const [UpdateSanctionDto, _$UpdateSanctionDto];

  @override
  final String wireName = r'UpdateSanctionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateSanctionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.sanctionType != null) {
      yield r'sanction_type';
      yield serializers.serialize(
        object.sanctionType,
        specifiedType: const FullType(String),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(String),
      );
    }
    if (object.startDate != null) {
      yield r'start_date';
      yield serializers.serialize(
        object.startDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.endDate != null) {
      yield r'end_date';
      yield serializers.serialize(
        object.endDate,
        specifiedType: const FullType(String),
      );
    }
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
    UpdateSanctionDto object, {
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
    required UpdateSanctionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'sanction_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sanctionType = valueDes;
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startDate = valueDes;
          break;
        case r'end_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.endDate = valueDes;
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
  UpdateSanctionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateSanctionDtoBuilder();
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
