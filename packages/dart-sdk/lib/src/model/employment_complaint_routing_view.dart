//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/employment_complaint_event_view.dart';
import 'package:brightpath_api/src/model/employment_case_notices_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_complaint_routing_view.g.dart';

/// EmploymentComplaintRoutingView
///
/// Properties:
/// * [event]
/// * [notices]
@BuiltValue()
abstract class EmploymentComplaintRoutingView
    implements
        Built<
          EmploymentComplaintRoutingView,
          EmploymentComplaintRoutingViewBuilder
        > {
  @BuiltValueField(wireName: r'event')
  EmploymentComplaintEventView get event;

  @BuiltValueField(wireName: r'notices')
  EmploymentCaseNoticesView get notices;

  EmploymentComplaintRoutingView._();

  factory EmploymentComplaintRoutingView([
    void updates(EmploymentComplaintRoutingViewBuilder b),
  ]) = _$EmploymentComplaintRoutingView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentComplaintRoutingViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentComplaintRoutingView> get serializer =>
      _$EmploymentComplaintRoutingViewSerializer();
}

class _$EmploymentComplaintRoutingViewSerializer
    implements PrimitiveSerializer<EmploymentComplaintRoutingView> {
  @override
  final Iterable<Type> types = const [
    EmploymentComplaintRoutingView,
    _$EmploymentComplaintRoutingView,
  ];

  @override
  final String wireName = r'EmploymentComplaintRoutingView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentComplaintRoutingView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'event';
    yield serializers.serialize(
      object.event,
      specifiedType: const FullType(EmploymentComplaintEventView),
    );
    yield r'notices';
    yield serializers.serialize(
      object.notices,
      specifiedType: const FullType(EmploymentCaseNoticesView),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentComplaintRoutingView object, {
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
    required EmploymentComplaintRoutingViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'event':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(EmploymentComplaintEventView),
                  )
                  as EmploymentComplaintEventView;
          result.event.replace(valueDes);
          break;
        case r'notices':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(EmploymentCaseNoticesView),
                  )
                  as EmploymentCaseNoticesView;
          result.notices.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentComplaintRoutingView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentComplaintRoutingViewBuilder();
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
