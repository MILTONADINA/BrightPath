//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_complaint_supervisor_item_view.g.dart';

/// EmploymentComplaintSupervisorItemView
///
/// Properties:
/// * [id]
/// * [receivedOn]
/// * [status]
@BuiltValue()
abstract class EmploymentComplaintSupervisorItemView
    implements
        Built<
          EmploymentComplaintSupervisorItemView,
          EmploymentComplaintSupervisorItemViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'received_on')
  Date get receivedOn;

  @BuiltValueField(wireName: r'status')
  String get status;

  EmploymentComplaintSupervisorItemView._();

  factory EmploymentComplaintSupervisorItemView([
    void updates(EmploymentComplaintSupervisorItemViewBuilder b),
  ]) = _$EmploymentComplaintSupervisorItemView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentComplaintSupervisorItemViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentComplaintSupervisorItemView> get serializer =>
      _$EmploymentComplaintSupervisorItemViewSerializer();
}

class _$EmploymentComplaintSupervisorItemViewSerializer
    implements PrimitiveSerializer<EmploymentComplaintSupervisorItemView> {
  @override
  final Iterable<Type> types = const [
    EmploymentComplaintSupervisorItemView,
    _$EmploymentComplaintSupervisorItemView,
  ];

  @override
  final String wireName = r'EmploymentComplaintSupervisorItemView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentComplaintSupervisorItemView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'received_on';
    yield serializers.serialize(
      object.receivedOn,
      specifiedType: const FullType(Date),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentComplaintSupervisorItemView object, {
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
    required EmploymentComplaintSupervisorItemViewBuilder result,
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
        case r'received_on':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.receivedOn = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentComplaintSupervisorItemView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentComplaintSupervisorItemViewBuilder();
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
